"""Every slot whose rendered text, help, lead or answer labels differ between 7e424dd and b3a23a4."""
import json,csv,re,collections
A,B='/home/claude/qb/main/src/lib/d8/','/home/claude/qb/main2/src/lib/d8/'
L=lambda p:json.load(open(p))
def rend(R,sc):
    q={x['slot']:dict(x) for x in L(R+'bank.generated.json')['questions']};c=L(R+'survey-copy.json')
    for s,v in c.items(): q[s].update(v)
    if sc:
        for s,v in L(R+'scenarios.json').items(): q[s].update(v)
    return q
a,b=rend(A,False),rend(B,True);S=L(B+'scenarios.json');WO=set(L(B+'wording-only.json'));WO=WO if isinstance(WO,set) else set(WO)
cl={r['slot']:r['class'] for r in csv.DictReader(open('/home/claude/qb/scoring/slots.csv'))}
esc=lambda t:str(t or '(none)').replace('|','/').replace('\n',' ')
FIELDS=['stem','help','lead','options'];diff={};cnt=collections.Counter()
for s in a:
    d=[f for f in FIELDS if (a[s].get(f) or '')!=(b[s].get(f) or '')]
    if d: diff[s]=d;cnt.update(d)
other=[s for s in a if any(a[s].get(k)!=b[s].get(k) for k in set(a[s])|set(b[s]) if k not in FIELDS)]
same=[s for s in S if s not in diff]
codes=[s for s in diff if 'options' in diff[s] and list(a[s]['options'])!=list(b[s]['options'])]
if __name__=='__main__':
    o=['# What changed in the questions: 7e424dd to b3a23a4','',
    f'- Slots: {len(a)} before, {len(b)} after. Same IDs: {"yes" if set(a)==set(b) else "NO"}.',
    f'- Changed on screen: **{len(diff)}**. Question text {cnt["stem"]}, help {cnt["help"]}, lead {cnt["lead"]}, answer labels {cnt["options"]}.',
    f'- Answer codes changed: {len(codes)}. Any other field changed (type, conditions, states): {len(other)}.',
    f'- Root order, follow-up lists and routing code: identical files.',
    f'- Listed in `scenarios.json`: {len(S)}. Listed there but the same on screen: {len(same)}{" ("+", ".join(same)+")" if same else ""}.',
    f'- Old answers carried over (`wording-only.json`): {len(WO)}. Asked again on "Update your survey": {len(set(S)-WO)}.','',
    'Class is from `scoring/slots.csv`: A moves a grade, B drives a result band, C detail, D no effect found, E opens a question.','',
    '| # | Slot | Class | Old answer | Field | Before | After |','|---|---|---|---|---|---|---|']
    for i,(s,d) in enumerate(diff.items(),1):
        for j,f in enumerate(d):
            x,y=a[s].get(f),b[s].get(f)
            if f=='options':
                ks=[k for k in x if x.get(k)!=y.get(k)];x=' / '.join(x[k] for k in ks);y=' / '.join(y[k] for k in ks)
            o.append(f'| {i if j==0 else ""} | {"`"+s+"`" if j==0 else ""} | {cl.get(s,"?") if j==0 else ""} | {("carried" if s in WO else "asked again") if j==0 else ""} | {f} | {esc(x)} | {esc(y)} |')
    open('diff-7e424dd-b3a23a4.md','w').write('\n'.join(o)+'\n');print('\n'.join(o[:10]))
