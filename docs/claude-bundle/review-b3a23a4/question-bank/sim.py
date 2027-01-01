import json,re,math,itertools,collections
ix=json.load(open('paths/_index.json'));full=ix['full'];N=[p['name'] for p in ix['paths']]
import subprocess
Q={}
for n in N:
    for r in json.load(open(f'paths/{n}.rendered.json')): 
        q=Q.setdefault(r['slot'],r); 
        if len(r['options'])>len(q['options']): Q[r['slot']]=r
pos={n:{s:i+1 for i,s in enumerate(p['active'])} for n,p in zip(N,ix['paths'])}
stop=set('a an the of to in on for and or be is are was were should would what which who how when if it its that this by with as at from do does you your i my they their them than can may one has have not no any all most more own about into between'.split())
def tok(t): 
    o=[]
    for w in re.findall(r"[a-z]+",t.lower().replace("’","'").replace("'s",'')):
        if w in stop or len(w)<2: continue
        for suf in('ing','ed','es','s'):
            if w.endswith(suf) and len(w)>len(suf)+3: w=w[:-len(suf)];break
        o.append(w)
    return o
T={s:set(tok(Q[s]['stem'])) for s in full}
df=collections.Counter(w for s in full for w in T[s]); idf={w:math.log(len(full)/df[w])+.3 for w in df}
def wj(a,b): u=a|b; return sum(idf[w] for w in a&b)/sum(idf[w] for w in u) if u else 0
def ct(a,b):
    d=min(sum(idf[w] for w in a),sum(idf[w] for w in b)); return sum(idf[w] for w in a&b)/d if d else 0
AGREE={'Strongly disagree','Disagree','Neither agree nor disagree','Agree','Strongly agree'}
NORM={r'[^a-z ]':''}
def on(x): return ' '.join(tok(x))
O={s:set() if set(Q[s]['options'])==AGREE else {on(o) for o in Q[s]['options']} for s in full}
def oj(a,b): return len(a&b)/len(a|b) if a and b else 0
ALL={s:T[s]|{w for o in O[s] for w in o.split()} for s in full}
for s in full:
    for w in ALL[s]: idf.setdefault(w,math.log(len(full)/2))
rows=[]
for i,a in enumerate(full):
    for b in full[i+1:]:
        j=wj(T[a],T[b]);c=ct(T[a],T[b]);o=oj(O[a],O[b]);f=wj(ALL[a],ALL[b])
        if j>=.35 or (c>=.6 and min(len(T[a]),len(T[b]))>=3) or (o>=.6 and j>=.12) or f>=.4: rows.append((a,b,j,c,o,f))
def gaps(a,b): 
    g=[pos[n][b]-pos[n][a] for n in N if a in pos[n] and b in pos[n]]; return g
rows.sort(key=lambda r:-max(r[2],r[5]))
json.dump([dict(a=a,b=b,stem=round(j,3),contain=round(c,3),opts=round(o,3),full=round(f,3)) for a,b,j,c,o,f in rows],open('_cands.json','w'))
print(len(rows))
for a,b,j,c,o,f in rows:
    g=gaps(a,b); print(f'{j:.2f} {c:.2f} {o:.2f} {f:.2f} gap {min(g) if g else "-"}..{max(g) if g else "-"} {a} | {b}')
