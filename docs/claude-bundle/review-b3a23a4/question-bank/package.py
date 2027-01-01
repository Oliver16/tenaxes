"""Rebased package. Order: modules.py, build-order.py, build-scenarios.py, then this."""
import re
src=open('/home/claude/qb/proposal/package.py').read()
head=src.split('# screens\n')[0].replace("/home/claude/qb/proposal","/home/claude/qb/pass2").replace("from wording import W,HELP","from importlib.machinery import SourceFileLoader as _L\nBS=_L('bs','build-scenarios.py').load_module()").replace("PJ=json.load(open(C+'pairs.json'))","PJ=json.load(open('/home/claude/qb/content/pairs.json'))").replace("open('local-score-tests.json')","open('/home/claude/qb/proposal/local-score-tests.json')").replace("from modules import *","from modules import *\nimport glob")
head=head.replace('if s not in DROP]','if True]').replace('if v[0] in DROP: continue','pass')
exec(head)
exec(open('readings21.py').read())
CAND=DROP
for g in GR:
    if g['id']=='owners-today': g['note']='Place straight after the first grid.'
assert len(CD)==len(CARD) and len(GR)==len(GRIDS)
P9=dict(afterFirst='You said {X}. Now the mill is in a large city with many other employers. Everything else is the same.',afterSecond='You said {X}. Now the mill is in a rural county with few other employers. Everything else is the same.')
for c in CD:
    if c['id']=='P9': c.update(P9)
# approved eight: one option set tidied, same scenario
FIRST[1]['stem']='Each plan costs about the same. Which should it pay for?'
FIRST[1]['options']=['A higher flood wall. Every house is protected, and the wetland downstream dries out','Restoring the wetland. Floods get smaller, and about fifty houses stay at risk','Buying the fifty houses and letting that land flood. The owners have to move','None of these']
DUTY=[
nq('NEW/duty-own-government','Now think about the government of the country where you live.','Do you have a moral duty to follow its laws, even when no one would ever find out?',['Yes, all of them','Yes, except laws that are seriously unjust','No. This government has not earned it','No. No government could earn it','Another view'],'Duty to one\'s own government','The bank asks about governments in general, never the reader\'s own','S1.b/Common/2/Duty','sta-duty'),
nq('NEW/duty-abusive-government','A government jails its critics and has canceled elections. It still has ordinary laws, such as paying taxes and registering cars.','Do people there have a moral duty to follow those ordinary laws?',['Yes, all of them','Only laws that protect other people, such as traffic rules','No. That government has lost the right to be obeyed','No. No government has that right','Another view'],'Whether abuse of rights ends the duty to obey','Only S1.a/D07k/limits comes near, and it is about constitutional limits','','sta-duty')]
NQ={x['id']:x for x in FIRST+SECOND+DUTY}
DUPOF={'EC-01/D07c/today-investor':['EC-01/Common/1'],'EC-01/D07c/today-working':['EC-01/Common/2'],'EC-25/D07c/equal-terms':[],'EN-01/Cases/1':['EN-01/Common/1'],'EN-01/Cases/2':['EN-01/Common/1'],'C4b.a/Cases/1':['C4b.a/Common/1'],'C4b.a/Cases/2':['C4b.a/Common/1'],'S3.b/Cases/1':['S3.b/Common/1'],'S3.b/Cases/2':['S3.b/Common/1'],'S1.f/Common/2/Duty':['S1.f/Common/2'],'S1.f/Common/3/Duty':['S1.f/Common/3'],'S1.f/Common/4/Duty':['S1.f/Common/4'],'S1.f/Clarify/2/Duty':['S1.f/Clarify/2'],'S1.f/Explore/1/Duty':['S1.f/Explore/1'],'S1.f/Explore/2/Duty':['S1.f/Explore/2'],'EC-16/Common/2/Duty':['EC-16/Common/2'],'EC-16/Clarify/1/Duty':['EC-16/Clarify/1'],'EC-02/Common/1/closure':['EC-02/Cases/1'],'BE-01/D07g/ethnicity':[]}
REP={'EC-01/D07c/today-investor':('NEW/home-buyers','Limits on large owners, in a live case'),
'EC-01/D07c/today-working':('NEW/property-reasons','What makes something yours: a deed, or use and work'),
'EC-25/D07c/equal-terms':('NEW/last-store','The same concern for small firms, as a public decision with a price'),
'EN-01/Cases/1':('NEW/flood-town','Nature against homes'),'EN-01/Cases/2':('NEW/nature-reasons','Clean energy against untouched land, a split inside green politics'),
'C4b.a/Cases/1':('NEW/repair-neighborhood','Who is owed repair: victims, heirs or the whole group'),'C4b.a/Cases/2':('NEW/university-places','Race or income as the basis for help'),
'S3.b/Cases/1':('NEW/face-cameras','Watching everyone in public places'),'S3.b/Cases/2':('NEW/value-conflict','Tracking in an emergency that is not a crime'),
'S1.f/Common/2/Duty':('NEW/duty-own-government','Duty to one\'s own government (owner\'s request)'),'S1.f/Common/3/Duty':('NEW/duty-abusive-government','Duty under a government that abuses rights (owner\'s request)'),
'S1.f/Common/4/Duty':('NEW/road-tax','How much the public owes a few people in a costly place'),'S1.f/Clarify/2/Duty':('NEW/loan-program','What people are owed when a machine decides'),
'S1.f/Explore/1/Duty':('NEW/freedom-default','When the state may set standards for a job'),'S1.f/Explore/2/Duty':('NEW/hearing-loss','Protecting adults from their own choices'),
'EC-16/Common/2/Duty':('NEW/top-tax','How steep income tax should be'),'EC-16/Clarify/1/Duty':('NEW/equal-claim-land','Who owns the value of natural resources'),
'EC-02/Common/1/closure':('NEW/firm-approval-cases','Who can stop monitoring at work'),'BE-01/D07g/ethnicity':('NEW/nation-belonging','Birth or upbringing as the basis of belonging')}
assert set(REP)==set(CAND)==set(DUPOF) and len({v[0] for v in REP.values()})==19
for x in FIRST+SECOND+DUTY: x['replaces']=next((s for s,v in REP.items() if v[0]==x['id']),'Room freed by the cards and grids')
OK={x['id'] for x in FIRST}
mod={r:m['id'] for m in J['modules'] for r in m['roots']}
TB=[]
for n,a in P.items():
    act,own=B.run(J['roots'],a,True,mod);g=len(B.screens(act,own));left=[s for s in act if s not in CAND];d=len(B.screens(left,own))
    gate=0 if 'replace' in(a.get('PH-04/Common/1'),a.get('PH-04/Common/2')) else 2
    later=[v[0] for v in REP.values() if v[0] not in OK and v[0] not in{x['id'] for x in DUTY}]
    TB.append(dict(path=n,today=len(act),grouped=g,plus=g-gate+len(FIRST)+len(DUTY),swapped=d-gate+len(FIRST)+len(DUTY)+len(later)))
Q2=BS.b                                   # text in edition cases-1
def rew():
    E={}
    def ent(s): return E.setdefault(s,dict(slot=s,tier=[],action=[],current={k:Q2[s].get(k) for k in('stem','help','lead','options')},proposed=None,card=None,grid=None,module=mod.get(s),gate=None,requires=[],scoringClass=SCO[s]['class']))
    def add(s,t,a,r=None):
        e=ent(s)
        if t not in e['tier']: e['tier'].append(t)
        if a not in e['action']: e['action'].append(a)
        if r and r not in e['requires']: e['requires'].append(r)
        return e
    for m in J['moved']: add(m['slot'],1,'reorder')
    for s in B.DOM+list(INLINE): add(s,1,'place after its parent')['module']=mod[B.AUTH] if s in B.DOM else mod[INLINE[s]]
    for c in CD:
        for s,role in((c['principle'],'principle'),(c['first'],'first'),(c['second'],'second')):
            if s: e=add(s,2,'pair-card');e['card']=(e['card'] or[])+[dict(id=c['id'],role=role,**({'switchLine':c['afterFirst']} if role=='second' else {'switchLineIfShownSecond':c['afterSecond']} if role=='first' else {}))]
    for g in GR:
        for s,l in zip(g['slots'],g['rows']): add(s,2,'grid')['grid']=dict(id=g['id'],row=l,stem=g['stem'],answers=g['answers'])
    for s in BS.a:
        n=BS.text(s,BS.now)!=BS.text(s,BS.S);c=BS.text(s,BS.wc)!=BS.text(s,BS.now)
        if n:
            e=add(s,3,'reword',None if s in BS.same1 else 'scoring side confirms the meaning');q=dict(BS.a[s]);q.update(BS.now.get(s,{}));e['proposed']=dict(stem=q['stem'],help=q.get('help'),lead=q.get('lead'),options=q['options'],ships='now',answersFromCases1='carry' if s in BS.same1 else 'ask again')
        if c:
            e=add(s,2,'matched wording returns with the card or grid');q=dict(BS.a[s]);q.update(BS.wc.get(s,{}));e['withCards']=dict(stem=q['stem'],help=q.get('help'),lead=q.get('lead'),options=q['options'],answersFromCases1='carry' if s in BS.same1 else 'ask again')
    for s in CAND: e=add(s,4,'candidate to repurpose','scoring review');e['replaceWith']=REP[s][0]
    for s in('EC-16/D07g/transition','EC-16/D07g/endpoint'): e=add(s,4,'gate and replace','scoring rule');e['gate']=[{'PH-04/Common/1':['replace']},'or',{'PH-04/Common/2':['replace']}];e['replaceWith']={'EC-16/D07g/transition':TRANS[0]['id'],'EC-16/D07g/endpoint':TRANS[1]['id']}[s]
    for s in RD: add(s,4,'needs a reading','scoring rule')
    st=lambda x:'approved by the owner' if x['id'] in OK else 'asked for by the owner, wording not yet seen' if x in DUTY else 'with the gate' if x in TRANS else 'draft'
    new=[dict(id=x['id'],status=st(x),lead=x['lead'],stem=x['stem'],options=x['options'],control=x['control'],module=x['module'],measures=x.get('construct'),inPlaceOf=x['replaces'],requires=['scoring rule','new reading','new edition']) for x in TRANS+FIRST+DUTY+SECOND]
    return dict(commit='b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb',note='One entry per slot. current is the text in edition cases-1. scoringClass is from scoring/slots.csv: A moves a grade, B drives a result band, C detail, D no effect found, E opens a question. That review has not published its report.',moduleLeads=[dict(module=m['id'],part=m['part'],lead=m['lead']) for m in J['modules']],slots=list(E.values()),newQuestions=new)
if __name__=='__main__':
    R=rew();json.dump(R,open('rewrites.json','w'),indent=1,ensure_ascii=False)
    import collections;print(len(R['slots']),collections.Counter(t for e in R['slots'] for t in e['tier']),'cards',len(CD),'grids',len(GR),sum(len(g['slots']) for g in GR),'new',len(R['newQuestions']))
    for t in TB: print(t)
    print([(c['id'],c['first'],c['second'],c['principle'],c['afterFirst'],c['afterSecond']) for c in CD if c['first'] in CAND or c['second'] in CAND]);print([(g['id'],g['slots'],g['stem'],g['rows'],g['note']) for g in GR if set(g['slots'])&set(CAND)]);print(next(m for m in J['modules'] if m['id']=='sta-duty'))
