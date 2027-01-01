# every pair with the same option list whose stems share everything except one contiguous swapped stretch
import json,re,collections
ix=json.load(open('paths/_index.json'));full=ix['full'];Q={}
for p in ix['paths']:
    for r in json.load(open(f"paths/{p['name']}.rendered.json")):
        if r['slot'] not in Q or len(r['options'])>len(Q[r['slot']]['options']): Q[r['slot']]=r
w={s:re.findall(r"[\w$%'’.-]+",Q[s]['stem'].lower()) for s in full}
opt=collections.defaultdict(list)
for s in full: opt[(Q[s]['control']=='multi',tuple(sorted(Q[s]['codes'])))].append(s)
par={s:s for s in full}
def f(x):
    while par[x]!=x:x=par[x]
    return x
pairs=[]
for k,g in opt.items():
    for i,a in enumerate(g):
        for b in g[i+1:]:
            A,B=w[a],w[b];n=min(len(A),len(B));p=0
            while p<n and A[p]==B[p]:p+=1
            s=0
            while s<n-p and A[-1-s]==B[-1-s]:s+=1
            same=(p+s)/max(len(A),len(B))
            if same>=.5: pairs.append((a,b,round(same,2)));par[f(a)]=f(b)
fam=collections.defaultdict(list)
for s in full: fam[f(s)].append(s)
F=[v for v in fam.values() if len(v)>1];json.dump(dict(families=F,pairs=pairs),open('_fam.json','w'),indent=1)
if __name__=='__main__':
    print(len(F))
    for v in F: print(len(v),Q[v[0]]['control'],v)
    print('IDENTICAL OPTION LABELS, not agree scale, stems differ more:')
    for k,g in opt.items():
        if len(g)>1 and len(k[1])!=5 or 'sd' not in k[1] and len(g)>1: print(len(g),g)
