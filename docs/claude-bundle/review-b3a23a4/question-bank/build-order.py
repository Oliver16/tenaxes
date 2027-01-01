"""Orders the modules and writes root-order.json. Run: python3 build-order.py"""
import json,random,statistics as st,glob,os,itertools,sys
sys.dont_write_bytecode=True
from modules import *
D=json.load(open(M+'lib/d8/bank.generated.json'));by={q['slot']:q for q in D['questions']};bank=[q['slot'] for q in D['questions']];kids=D['children']
DOM,PIL,AUTH,PAR=bank[479:484],bank[698:],bank[484],bank[477]
P={}
for f in sorted(glob.glob(C+'paths/*.json')):
    n=os.path.basename(f)[:-5]
    if 'rendered' in n or n[0]=='_': continue
    P[n]=json.load(open(f))['answers']
def sig(q,v):
    if v in('skip','unsure'): return []
    if isinstance(v,list): return v
    if not q.get('states'): return [v]
    return [q['states'][v]] if q['states'].get(v) else []
def run(roots,ans,inline=True,mod=None):
    act=[];used={};ev={};seen=set();owner={};cur=[None];inv={a:s for s,a in INLINE.items()}
    def visit(s,x=False):
        if s in seen: return
        q=by[s]
        if q.get('endorsedFrom') and not all(k in used for k in q['endorsedFrom'].values()): return
        if not x and q.get('when') and not any(all(c['id'] in used and ('affirmed' not in ev[c['id']] if '$notAffirmed' in c['values'] else any('*' in c['values'] or e in c['values'] for e in ev[c['id']])) for c in g) for g in q['when']): return
        seen.add(s);act.append(s);owner[s]=cur[0];used[s]=ans[s];ev[s]=sig(q,ans[s])
        for c in kids.get(s,[]): visit(c)
        if inline:
            if s==AUTH and ans[s] in('a','sa') and ans[PAR]!='experts': [visit(d,True) for d in DOM]
            if s in inv: visit(inv[s])
    for r in roots: cur[0]=mod[r] if mod else None; visit(r)
    if not inline:
        if ans[AUTH] in('a','sa') and ans[PAR]!='experts': [visit(d,True) for d in DOM]
        for p in PIL: visit(p)
    return act,owner
gu={s:'g:'+g[0] for g in GRIDS for s in g[1]};cu={s:'c:'+k for k,v in CARD.items() for s in v[:2]};cu.update({n:'c:'+k for k,n in NP.items()})
unit=lambda s:gu.get(s) or cu.get(s) or s
SC={q['slot'] for q in D['questions'] if q['ids']==['sd','d','n','a','sa']}
def kind(s,after=True):
    if after and s in gu: return 'grid'
    if after and s in cu: return 'card'
    return 'checklist' if by[s]['multi'] else 'agree' if s in SC else 'choice'
from importlib import util
gr=json.load(open(M+'app/d8/genome-readings.json'));pl={b:c['name'] for c in gr['chromosomes'] for r in c['regions'] for b in r['bands']}
HOME={};
for m in MODS:
    for s in m['roots']: HOME[s]=m['chapter']
def chap0(s):
    x=(gr['slots'].get(s) or [None])[0];h=gr['bands'].get(x,{}).get('host',x);return pl.get(h) or CHAP[HOME[s]] if s in HOME or pl.get(h) else None
def runs(seq):
    o=[];
    for k,g in itertools.groupby(seq): o.append((k,len(list(g))))
    return o
pct=lambda v,p:sorted(v)[min(len(v)-1,int(p*len(v)))]
def screens(act,owner=None):
    out=[];seen=set()
    for s in act:
        u=(owner or {}).get(s),unit(s)
        if u in seen: continue
        seen.add(u);out.append(s)
    return out
def metrics(seq,ans):
    roots=[r for m in seq for r in m['roots']];mod={r:m['id'] for m in seq for r in m['roots']};ch={m['id']:m['chapter'] for m in seq}
    act,own=run(roots,ans,True,mod);sc=screens(act,own);r=runs([ch[own[s]] for s in sc]);L=[x[1] for x in r];k=runs([kind(s) for s in sc])
    size={};[size.__setitem__(own[s],size.get(own[s],0)+1) for s in sc]
    return dict(questions=len(act),screens=len(sc),longestTopicRun=max(L),medianRun=st.median(L),p90Run=pct(L,.9),topicSwitches=len(L)-1,longestKindRun=max(x[1] for x in k),longestAgree=max([x[1] for x in k if x[0]=='agree']),modules=len(size)),act,own,size
def before(ans):
    act,_=run(old,ans,False);r=runs([chap0(s) for s in act]);L=[x[1] for x in r];k=runs([kind(s,False) for s in act])
    t=[s.split('/')[0] for s in act if not re.match(r'^[TPN]\d',s) and '/Cases/' not in s];seen=set();back=0;last=None
    for x in t:
        if x!=last and x in seen: back+=1
        seen.add(x);last=x
    return dict(questions=len(act),longestTopicRun=max(L),medianRun=st.median(L),p90Run=pct(L,.9),topicSwitches=len(L)-1,returnsUnannounced=back,longestKindRun=max(x[1] for x in k)),act
BY={m['id']:m for m in MODS}
NEED={b:[a for x,a in AFTER if x==b] for b in BY}
# control kinds of a module on a typical path, used to avoid long runs of one kind across module borders
cent=P['technocratic-centrist']
def sketch(m):
    a,_=run(m['roots'],cent);return [kind(s) for s in screens(a)]
SK={m['id']:sketch(m) for m in MODS}
def schedule(seed=None,gap=3):
    """Even spacing per chapter, no chapter repeated inside the last `gap` modules, prerequisites first."""
    R=random.Random(seed) if seed is not None else None;n=len(MODS);by_ch={}
    for m in MODS: by_ch.setdefault(m['chapter'],[]).append(m['id'])
    want={}
    for c,l in by_ch.items():
        l=list(l)
        if R: R.shuffle(l)
        else:
            w={'P':0,'S':1,'A':2};l.sort(key=lambda i:w[BY[i]['weight']]);l=[l[int(j*7)%len(l)] if __import__('math').gcd(7,len(l))==1 else l[j] for j in range(len(l))]
        for _ in range(4):
            for i in l[:]:
                for a in NEED[i]:
                    if a in l and l.index(a)>l.index(i): l.remove(a);l.insert(l.index(i),a)
        off=R.random() if R else (c*7%18)/18
        for j,i in enumerate(l): want[i]=(j+off)/len(l)*n
    out=[];left=set(want);tail=[]
    while left:
        t=len(out);rec=[BY[i]['chapter'] for i in out[-gap:]];best=None
        for i in left:
            if any(a in left for a in NEED[i]): continue
            c=BY[i]['chapter'];rem=sum(BY[j]['chapter']==c for j in left)
            cost=(want[i]-t)-(len(left)/max(1,rem)<gap+2)*50
            if c in rec: cost+=1000
            kk=SK[i];
            if tail and kk and kk[0]==tail[-1]:
                a=next((x for x in range(len(kk)) if kk[x]!=kk[0]),len(kk));b=next((x for x in range(len(tail)) if tail[-1-x]!=tail[-1]),len(tail))
                if a+b>6: cost+=(a+b-6)*8
            w=[BY[j]['weight'] for j in out[-2:]]
            if w and BY[i]['weight']!='P' and BY[i]['weight']==w[-1]: cost+=6
            if t==0 and BY[i]['weight']!='P': cost+=500
            if best is None or (cost,i)<best: best=(cost,i)
        out.append(best[1]);left.discard(best[1]);tail=(tail+SK[best[1]])[-20:]
    return [BY[i] for i in out]
def gaps(seq):
    last={};g=[]
    for i,m in enumerate(seq):
        if m['chapter'] in last: g.append(i-last[m['chapter']])
        last[m['chapter']]=i
    return min(g)
if __name__=='__main__':
    ns2={};exec(open(C+'groups.py').read(),ns2);mod={r:m['id'] for m in MODS for r in m['roots']}
    split=[x[0] for x in ns2['G'] if x[2]!='a' and x[0]!='law-then-favor' and len({mod[s] for s in x[1] if s in mod})>1]
    assert all(len({mod[s] for s in g[1] if s in mod})<=1 for g in GRIDS) and all(len({mod[s] for s in v[:2] if s in mod})<=1 for v in CARD.values())
    fixed=schedule();orders=[fixed];tried=0
    def good(o):
        z=[metrics(o,a)[0] for a in P.values()];return gaps(o)>=5 and max(x['longestKindRun'] for x in z)<=8 and max(x['longestTopicRun'] for x in z)<=9
    while not good(fixed): tried+=1;fixed=schedule(tried)
    orders=[fixed]
    while len(orders)<128:
        tried+=1;o=schedule(tried)
        if good(o): orders.append(o)
    roots=[r for m in fixed for r in m['roots']];pos={s:i for i,s in enumerate(roots)}
    parts=7;edge=[round(k*len(fixed)/parts) for k in range(parts+1)]
    part={m['id']:next(k for k in range(1,parts+1) if i<edge[k]) for i,m in enumerate(fixed)}
    EV={}
    for n,a in P.items():
        b,act0=before(a);x,act1,own,size=metrics(fixed,a);assert sorted(act0)==sorted(act1),n
        seq=[part[own[s]] for s in screens(act1,own)];EV[n]=dict(before=b,after=x,partSizes=[seq.count(k) for k in range(1,parts+1)],moduleSizes=size,lookalikeOutsideModule=[])
        for c in json.load(open(C+'_cands.json')):
            if (c['stem']>=.5 or c['full']>=.5) and c['a'] in own and c['b'] in own and own[c['a']]!=own[c['b']]: EV[n]['lookalikeOutsideModule'].append([c['a'],c['b'],c['stem'],c['full']])
    json.dump(EV,open('evidence.json','w'),indent=1)
    spread=[st.mean([sum(o.index(BY[i])/len(o) for o in orders)/len(orders)]) for i in BY]
    json.dump(dict(commit='b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb',
      rule='Questions are grouped into 112 modules. Everything that refers to, follows from or looks like an earlier question is in the same module. Modules are then mixed so that no result chapter returns within four modules.',
      roots=roots,
      moved=[dict(slot=s,module=mod[s],oldIndex=idx[s],newIndex=pos[s],follows=roots[pos[s]-1] if pos[s] else None) for s in old if (roots[pos[s]-1] if pos[s] else None)!=(old[idx[s]-1] if idx[s] else None)],
      placeInModule=dict(note='These eight are not roots. bank.ts now adds them after everything else. Visit each straight after the question named here, under the same conditions as today.',policyAreas=dict(slots=DOM,after=AUTH,condition=f'{AUTH} is a or sa, and {PAR} is not experts'),alwaysAsked=INLINE),
      modules=[dict(id=m['id'],chapter=CHAP[m['chapter']],lead=m['lead'],weight={'P':'plain','A':'abstract','S':'long scenarios'}[m['weight']],part=part[m['id']],roots=m['roots'],after=NEED[m['id']]) for m in fixed],
      prerequisites=AFTER,parts=dict(count=parts,startsAtModule=[fixed[e]['id'] for e in edge[:-1]]),
      orders=dict(note='Every person gets one of these at random. Order 0 is the one written out above as an example. 1 to 127 are other orders that pass the same checks on all ten test paths. A draft needs to store only the number.',list=[[m['id'] for m in o] for o in orders]),
      current=old),open('root-order.json','w'),indent=1)
    print('modules',len(fixed),'moved',sum((roots[pos[s]-1] if pos[s] else None)!=(old[idx[s]-1] if idx[s] else None) for s in old),'tried',tried,'split groups',split)
    print({n:(e['before']['longestTopicRun'],e['after']['longestTopicRun'],e['partSizes'],e['lookalikeOutsideModule']) for n,e in EV.items()})
    import collections
    al=[v for e in EV.values() for v in e['moduleSizes'].values()];print(collections.Counter(al));print(collections.Counter(k for e in EV.values() for k,v in e['moduleSizes'].items() if v>8))
    first=[sorted({o.index(BY[i]) for o in orders}) for i in BY];print('position spread, modules',min(max(f)-min(f) for f in first),max(max(f)-min(f) for f in first))
