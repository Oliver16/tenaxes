"""Builds the two proposed scenarios.json files, their wording-only lists, and the carry list from cases-1.
now: his file, with the faulty revisions fixed and the remaining rewrites added. Ships alone, before cards and grids.
with-cards: the same, but matched pairs and grid rows go back to matched wording. Ships only together with cards and grids."""
import json,sys,re
sys.dont_write_bytecode=True
from importlib.machinery import SourceFileLoader as L
d=L('md','/home/claude/qb/pass2/make-diff.py').load_module();V=L('v','/home/claude/qb/pass2/verdicts.py').load_module()
wm=L('w','/home/claude/qb/proposal/wording.py').load_module();D=L('d','/home/claude/qb/pass2/design.py').load_module()
a,b,S,WO=d.a,d.b,d.S,d.WO
# explicit-stem rule: new in pass two
EXPL={
'EN-04/Clarify/1':('A construction project would permanently fill in a wetland. What is the least serious human need that could justify the loss?','same','"A development" can be read as an event or a policy.'),
'EN-01/Clarify/1':('Suppose a construction project would make a species die out. Saving the species should come first, however much money the project would bring in.','same','Same reason.'),
'S3.c/Common/1':('Public officials, such as those who decide on building permits, work by published rules. When should they be allowed to depart from those rules?','same','Says which officials and which rules.'),
'CU-09/D07b/subsidiarity':('Some tasks, such as running a food bank, can be done well by families, local groups or charities. Government should leave those tasks to them.','same','"A task" now has an example.'),
'S2.a/D07e/regeneration':('Restoring the nation to greatness should take priority over letting people speak out against the government.','check','"Political dissent" in plain words.'),
'BE-06/D07k/own-nation':('Think of the nation or people you most feel part of. It should govern itself in its own independent country, whatever is decided for other nations.','same','Says which nation the reader should have in mind.'),
}
mine={s:v for s,v in wm.W.items() if s not in S}            # his edition left these alone
final={};why={}
def put(s,src,**f):
    base={k:a[s].get(k) for k in('stem','help','lead')};e={k:v for k,v in f.items() if v is not None and v!=(a[s].get(k) or '')}
    if 'options' in f and f['options']:
        assert set(f['options'])==set(a[s]['options']),s;e['options']={k:f['options'][k] for k in a[s]['options']}
    final[s]=e or None;why[s]=src
restore=set();now=dict(S)
for s,_,f,_w in V.NOW:
    if f=='restore': now.pop(s);restore.add(s)
    elif s=='EC-02/Common/1': now[s]={**S[s],**f}
    elif 'options' in f or s in('S1.b/P87/duty',): put(s,'now',**f);now[s]=final[s]
    else:
        e={k:v for k,v in S[s].items() if k!='stem'};e.update(f);now[s]=e
same1=set()      # meaning unchanged from cases-1
for s,(t,o,sure,_n) in mine.items():
    e={'stem':t.replace('**','**')}
    if o: e['options']={k:o[k] for k in a[s]['options']}
    now[s]=e
    if sure=='same': same1.add(s)
for s,(t,sure,_n) in EXPL.items():
    now[s]={**{k:v for k,v in S.get(s,{}).items() if k!='stem'},'stem':t}
    if sure=='same': same1.add(s)
for s,(f,t,_n) in wm.HELP.items():
    if s=='S1.e/Common/3': continue   # his stem now has the landlord example
    now[s]={**now.get(s,{}),f:t};same1.add(s)
same1|={'EN-09/D08/habitat','EC-02/Common/1'}
grid={s for g in D.GRIDS for s in g[1]};cards=set(V.CARDS)|{s for v in D.CARD.values() for s in v[:2]}
wc=dict(now);back=set()
keepnew={x[0] for x in V.NOW if x[2]!='restore'}|set(mine)|set(EXPL)|(set(wm.HELP)-{'S1.e/Common/3'})
# P9 keeps his better fact in both halves; race and sentencing fixes stay
for s in sorted(grid|cards):
    if s in wc and s not in {k for k in keepnew if k not in('P10b',)} and s not in('P9a','P9b'): wc.pop(s);back.add(s)
bad={x[0] for x in V.NOW}
same1|={s for s in back if s in WO and s not in bad}   # he already judged old and new text equal
def text(s,F): x=dict(a[s]);x.update(F.get(s,{}));return tuple(json.dumps(x.get(k) or None,sort_keys=True) for k in('stem','help','lead','options'))
def lists(F):
    w89=[s for s in F if (s in WO and F[s]==S.get(s)) or s in same1 and (s not in S or s in WO)]
    ch=[s for s in a if text(s,F)!=text(s,S)];return w89,[s for s in ch if s in same1],[s for s in ch if s not in same1]
if __name__=='__main__':
    order=list(a)
    for n,F in(('now',now),('with-cards',wc)):
        F={s:F[s] for s in order if s in F and text(s,F)!=text(s,{})};w,c,g=lists(F)
        json.dump(F,open(f'scenarios.{n}.proposed.json','w'),indent=2,ensure_ascii=False);open(f'scenarios.{n}.proposed.json','a').write('\n')
        json.dump([s for s in order if s in w and s in F],open(f'wording-only.{n}.proposed.json','w'),indent=2)
        json.dump(dict(note='For people whose answers were given in edition cases-1. Slots not listed are unchanged and carry over.',carry=c,askAgain=g),open(f'carry-from-cases-1.{n}.json','w'),indent=1)
        print(n,'scenarios',len(F),'wording-only',len([s for s in w if s in F]),'changed from cases-1:',len(c)+len(g),'carry',len(c),'ask again',len(g))
    print('restored now',len(restore),'mine',len(mine),'expl',len(EXPL),'back with cards',len(back))
    print(sorted(back)); 
