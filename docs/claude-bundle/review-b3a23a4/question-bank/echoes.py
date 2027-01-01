"""480-520 window and far-apart look-alikes, before and after the 338 revisions."""
ns={};exec(open('groups.py').read(),ns);exec(open('status.py').read(),ns)
import json
G=ns['G'];ST=ns['ST'];import glob,os
I={os.path.basename(f)[:-14]:[r['slot'] for r in json.load(open(f))] for f in sorted(glob.glob('paths/*.rendered.json'))}
N=lambda f:{frozenset((x['a'],x['b'])) for x in json.load(open(f))}
old,new=N('/home/claude/qb/content/_cands.json'),N('_cands.json');R={}
for n,A in I.items():
    if n.startswith('_') or not isinstance(A,list) or not isinstance(A[0],str): continue
    p={s:j+1 for j,s in enumerate(A)};seg=[s for s in A if 480<=p[s]<=520]
    e=lambda GG:sum(any(s in x[1] and any(y in p and p[y]<p[s]-20 for y in x[1]) for x in GG) for s in seg)
    t=sum(any(x.split('/')[0]==s.split('/')[0] for x in A[:p[s]-21]) for s in seg)
    w=lambda Z,S:sum(any(frozenset((s,y)) in Z and p[y]<p[s]-20 for y in A) for s in S)
    R[n]=dict(screens=len(seg),topicReturns=t,echoes=e(G),echoesNotFixed=e([x for x in G if ST.get(x[0],('U',))[0]!='F']),similarWordingOld=w(old,A),similarWordingNew=w(new,A),windowOld=w(old,seg),windowNew=w(new,seg))
json.dump(R,open('echoes.json','w'),indent=1)
if __name__=='__main__':
    for n,r in R.items(): print(n,r)
