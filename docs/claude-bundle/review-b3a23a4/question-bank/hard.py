# reading difficulty of every rendered stem (Flesch-Kincaid grade, rough syllable count) + stacked-condition phrases
import json,re,statistics as st
ix=json.load(open('paths/_index.json'));Q={}
for p in ix['paths']:
    for r in json.load(open(f"paths/{p['name']}.rendered.json")): Q.setdefault(r['slot'],r)
def syl(w):
    w=re.sub('[^a-z]','',w.lower()); n=len(re.findall('[aeiouy]+',w))
    if w.endswith('e') and not w.endswith('le') and n>1:n-=1
    return max(1,n)
W=lambda t:re.findall(r"[A-Za-z’']+",t)
def fk(t):
    s=[x for x in re.split(r'[.?!]+\s',t.strip()) if W(x)]; w=W(t); return .39*len(w)/len(s)+11.8*sum(map(syl,w))/len(w)-15.59,max(len(W(x)) for x in s)
STIP=re.compile(r"equally|proportionate|all else|regardless|apart from|even (?:if|when|where|though|without)|are equal|given the|solely|unless|independent reasons|beyond what|already|same conditions|in its own right|no one else is|at stake",re.I)
R=[(round(fk(Q[s]['stem'])[0],1),fk(Q[s]['stem'])[1],len(STIP.findall(Q[s]['stem'])),s) for s in ix['full']]
g=[x[0] for x in R]
json.dump([dict(slot=s,grade=a,longestSentenceWords=b,conditions=c) for a,b,c,s in R],open('readability.json','w'))
if __name__=='__main__':
    print('median',st.median(g),'p90',sorted(g)[int(.9*len(g))],'n>=16',sum(x>=16 for x in g),'conditions>=1',sum(x[2]>0 for x in R))
    top=sorted(R,reverse=True)[:45]
    for a,b,c,s in top: print(a,b,c,s,'|',Q[s]['stem'][:230])
    print('--- conditions + long or hard'); t={x[3] for x in top}
    for a,b,c,s in R:
        if c and s not in t and (b>=27 or c>1 or a>=13): print(a,b,c,s,'|',Q[s]['stem'][:230])
    roots=json.load(open('/home/claude/qb/main2/src/lib/d8/bank.generated.json'))['roots']
    L=[s for s in roots[402:] if 'D07' in s or '/D08' in s]
    print('late roots',len(L),'no lead',sum(not Q[s]['lead'] for s in L),'no lead or help',sum(not Q[s]['lead'] and not Q[s]['help'] for s in L))
    print('all with lead',sum(bool(Q[s]['lead']) for s in ix['full']),'of 701')
