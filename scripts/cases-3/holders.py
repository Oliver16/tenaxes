"""A sincere holder of each view: the answers its own table asks for (holders.json). Then the same sheet with every answer dropped
that a full match can do without (`fewest` in profile-notes.json). Findings have none. Run it after a change of rules.

python3 scripts/cases-3/holders.py"""
import json
import subprocess
import sys
from pathlib import Path

W = str(Path(__file__).resolve().parents[2])
sys.path[:0] = [W, W + '/scripts/cases-3']
from d8_runtime import cases3  # noqa: E402
from d8_runtime._cases3 import export89  # noqa: E402
from route import Survey  # noqa: E402

JS = """
const req=require('node:module').createRequire(process.cwd()+'/x.cjs'),{presentProfiles}=req('./src/app/d8/profile-presentation.ts')
require('node:readline').createInterface({input:process.stdin}).on('line',l=>{const d=JSON.parse(l);const r=presentProfiles(d.a,d.s,'cases-3');console.log(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,{grade:v.grade,policy:v.policy,rests:v.rests}]))))})
"""
P = subprocess.Popen(['node', '--import', 'tsx', '-e', JS], cwd=W, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)


def grades(a):
    """The grades on the page: the scorer, then the real matching step."""
    P.stdin.write(json.dumps({'a': a, 's': cases3.score(a)}) + '\n')
    P.stdin.flush()
    return json.loads(P.stdout.readline())


def alone(a, p):
    """The grade of one profile before the matching step, which can only lower it. So anything but a full match here settles it, quickly."""
    shown = export89.offered(a, export89.TABLES['when'], export89.TABLES['sources'])
    return export89.score(export89.TABLES['profiles'][p], export89.quiet(shown, export89.TABLES['exclusive']), shown)['grade']


path=Survey.built(); B=cases3.bank(); C=json.load(open(W+'/src/lib/d8/cases-3-catalog.json'))['rules']; T=json.load(open(W+'/src/app/d8/reconcile-cases-3.json')); SRC=json.load(open(W+'/scripts/cases-3/profiles.json'))
old=json.load(open(W+'/scripts/cases-3/profile-notes.json')); out={}; sheets={}; notfull=[]
def holder(p):
    bad={(x['all'][0]['slot'],c) for t in('blocks','limits') for x in T[t].get(p,[]) if len(x['all'])==1 for c in x['all'][0]['codes']}|{(s,c) for r in C[p].values() if r.get('kind') for l in r['oppose'] for s,cs in l if len(l)==1 for c in cs}
    a={}
    def give(line):
        new={}
        for s,cs in line:
            cs=[c.rstrip('!') for c in cs]; have=new.get(s,a.get(s))
            if B[s]['multi']:
                if have and set(have)&set(cs): continue
                free=[c for c in cs if (s,c) not in bad]
                if not free: return False
                new[s]=(have or [])+[free[-1]]
                if len(new[s])>1 and set(new[s])&set(B[s]['exclusive']): return False
            else:
                if have in cs: continue
                free=[c for c in cs if (s,c) not in bad]
                if have or not free: return False
                new[s]=free[-1]
        a.update(new); return True
    R=C[p]
    for r in sorted(R,key=lambda r:0 if R[r]['role']=='Core' else 1 if R[r].get('kind') else 2):
        if R[r]['role']=='Contradictory': continue
        if r==next((k for k,v in R.items() if v.get('kind') is None),None):
            for x in T['confirm'].get(p,[]): give([(y['slot'],y['codes']) for y in x['all']])
            for g in T['deciding'].get(p,[]): any(give([(y['slot'],y['codes'])]) for y in g)
        any(give(l) for l in R[r]['support'])
    for x in T['confirm'].get(p,[]): give([(y['slot'],y['codes']) for y in x['all']])
    for g in T['deciding'].get(p,[]): any(give([(y['slot'],y['codes'])]) for y in g)
    shut=lambda:[s for s in a if not path.opens(s,a)]
    more=True
    while more:
        # open each follow-up if its opening question is still free. That question may be a follow-up itself, so go on until nothing is added
        more=False
        for s in shut():
            for group in B[s]['when']:
                if all(t['id'] not in a and t['values'][0]!='$unless' for t in group):
                    for t in group: a[t['id']]=[t['values'][0]] if B[t['id']]['multi'] else t['values'][0]
                    more=True
                    break
    while gone:=shut():
        for s in gone: a.pop(s)
    return a
opened=lambda a: not [s for s in a if not path.opens(s,a)]
fix=lambda a:{s:v for s,v in a.items() if s in B}
for p in SRC:
    if p in T['findings']: continue
    tries=[holder(p),fix(old['fewest'].get(p) or {})]; tries.append({**tries[0],**tries[1]})
    good=[a for a in tries if a and opened(a) and grades(a)[p]['grade']=='full']
    if not good:
        r=grades(tries[0])[p]; notfull.append(p); print('NOT FULL',p,SRC[p]['name'],r['grade'],r['policy'][:260]); continue
    a=good[0]; sheets[p]=a; go=True
    while go:
        go=False
        for s in sorted(a,reverse=True):
            b={k:v for k,v in a.items() if k!=s}
            if opened(b) and alone(b, p)=='full' and grades(b)[p]['grade']=='full': a=b; go=True
    out[p]=a
old['fewest']=out; json.dump(old,open(W+'/scripts/cases-3/profile-notes.json','w'),ensure_ascii=False,indent=1); open(W+'/scripts/cases-3/profile-notes.json','a').write('\n')
json.dump(sheets,open(W+'/scripts/cases-3/holders.json','w'),ensure_ascii=False,indent=1); open(W+'/scripts/cases-3/holders.json','a').write('\n')
print(len(out),'full matches, fewest answers',min(map(len,out.values())),'not full',notfull)
