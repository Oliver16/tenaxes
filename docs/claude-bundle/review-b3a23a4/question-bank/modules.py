"""Hand-made modules. id | chapter index | weight | lead (under 60 characters) | roots.
A bare topic code means every root of that topic not named elsewhere. Weight: A abstract, S long scenarios, P plain."""
RAW='''
own-who|0|P|Business ownership: who should own one|EC-01/Common/1 EC-01/Common/2 EC-01/Common/3 EC-01/Common/4 EC-01/Common/5 EC-01/D07c/today-investor EC-01/D07c/today-working EC-01/D07c/today-coop EC-01/D07c/today-public EC-01/D08b/public EC-01/D08b/coop
own-mix|0|P|Business ownership: the mix you want|EC-01
own-run|0|P|Large companies: who runs them|EC-02
own-invest|0|P|Investment: who decides where money goes|EC-03
own-profit|0|P|Profit: who should share in it|EC-04 EC-21
own-size|0|P|Big owners: how much is too much|EC-05
own-land|0|P|Land and natural resources|EC-06
own-why|0|A|Private property: reasons and limits|EC-07
mkt-output|1|P|Prices and production: who decides|EC-08 T2
mkt-rules|1|P|Business: how far government should go|EC-13 EC-14/Common/1 EC-25 T1
mkt-merge|1|P|Monopolies: mergers and breakups|EC-15/Common/1 EC-15/Common/1/Preference EC-15/Common/2 EC-15/Common/2/Preference EC-15/Common/3 EC-15/Common/3/Preference
mkt-remedy|1|P|Monopolies: other ways to respond|EC-15
mkt-trade|1|P|Trade: imports and tariffs|EC-18 T4
mkt-union|1|P|Work: unions and pay agreements|EC-19 EC-20
mkt-class|1|A|Work: wages, owners and class|EC-22 EC-26 EC-10/D07e/strike
tax-who|2|P|Taxes: which ones, and who pays more|EC-16/Common/1 EC-16/D07b/main-tax EC-16/Repair/estate-tax EC-16/Repair/consumption-tax EC-16/Repair/low-total-burden
tax-rich|2|P|Taxes: large fortunes and land|EC-16/Common/2 EC-16/Clarify/1
tax-budget|2|P|Budgets, recessions and prices|EC-17.F EC-17.M
tax-income|2|A|Income: what people should receive|EC-09
tax-gap|2|P|Inequality: what government should aim for|EC-10 PH-07/D07/unity-reason T3
tax-service|2|P|Services: who provides and who pays|EC-11/Common/1 EC-11/D07b/main-guarantor EC-11/Common/2 EC-11/Common/3 EC-11/Clarify/1 EC-11/D08b/health EC-11/D08b/school T12
tax-jobless|2|S|Help for people out of work|EC-12 P9a P9b
ele-compete|3|P|Elections: who may compete|S5a.a S5a.b S5a.d
ele-hand|3|S|Elections: money, courts and results|S5a.c G7.a N3 P8a P8b
ele-head|3|P|Leaders: who holds which powers|S5b.b S5b.c S5b.d.appointments S5b.d.policy
ele-emerg|3|S|Emergencies: who may extend special powers|S5b.e
lim-check|4|S|Limits on a president and a ruling party|S5b.a P2a P2b P6a P6b
lim-const|4|P|Courts and the constitution|G2.a G2.b G3.a CU-07.N
lim-school|4|P|Schools and transit: state or federal|G1.a/Common/1 G1.a/Repair/education-delivery
lim-state|4|S|States and the federal government|G1.b.powers G1.a/D07b/state-decisions G1.b.voice N4 P1a P1b
lim-local|4|P|Towns: what should be decided locally|G1.c G1.a/D07b/more-local T10
lim-office|4|P|Officials: rules, mistakes and appeals|S3.c S5b.f/Common/1 S5b.f/Common/2 T11
pub-goal|5|P|Public goals: voters, officials or experts|G4a.a G4b.a
pub-vote|5|P|Public votes on laws|G5.a G5.b
pub-people|5|A|Ordinary people and those in power|G6.a G6.b G5.c
pub-major|5|P|Majority rule and its limits|G6.c T9
sta-obey|6|A|Government: its right to rule|S1.a
sta-duty|6|A|Obeying the law: when is it a duty|S1.b
sta-need|6|A|Government: how much there should be|S1.c EC-11/D07c/private-courts EC-11/D07c/private-police
sta-compel|6|P|Government: what it may make people do|S1.f/Common/1 EC-16/Common/1/Other S1.f/Common/2 S1.f/Common/3 S1.f/Common/4 S1.f/Clarify/2 S1.f/Explore/1 S1.f/Explore/2 S1.f/Cases/1 S1.f/Cases/2
sta-free|6|A|Freedom: what it takes to be free|S1.e/Common/1 S1.e/Common/2 S1.e/Common/3 S1.e/D07g/private-dependence S5b.f/D07k/challenge S1.e/D07i/public-duty
sta-step|6|A|Freedom: who has to justify a limit|S1.e/07/default S1.e/D07b/freedom-default S4.c
sta-body|6|S|Your body and your labor|S1.d.body S1.d.labor T6
civ-speech|7|S|Speech: views many people dislike|S2.a N5 P7a P7b
civ-protest|7|S|Protest: what a city may do|S2.c N6 P10a P10b T8
civ-group|7|S|News, groups and politics after work|S2.b S2.d N2 P4a P4b
civ-moral|7|S|Conscience and private morals|S4.b N1 P3a P3b
civ-risk|7|S|Risky choices: what the state may stop|S4.a SO-10
civ-gun|7|P|Handguns: owning and carrying|SO-09
law-desert|8|S|Punishment: when is it deserved|O5.a
law-goal|8|P|Sentencing: what else it is for|O5.d/Common/1 O5.d/Explore/1 O5.d/Repair/prevention O5.d/Repair/accountability O5.d/Repair/denunciation
law-amend|8|P|Victims: making things right|O5.b O5.c O5.d/D07g/acknowledge
law-severe|8|P|Sentences: how severe|SO-08 SO-08.capital
law-police|8|S|Police: searches, messages and arrests|S3.b S3.a T5
law-force|8|A|Force by private people|S3.d
law-order|8|P|Public order|S3.e
fam-marry|9|P|Marriage and children: the law's part|CU-03 CU-04/Common/1 CU-04/Common/2 CU-04/D07e/marriage CU-04/D07k/public-reasons CU-04/D07b/varied-families
fam-parent|9|P|Parents: work and care|SO-05 CU-04/Clarify/1
fam-child|9|S|Children: when parents disagree|CU-05 P5a P5b T7
fam-hire|9|S|Women and men: hiring and pay|SO-04/Common/1 SO-04/Common/1/Preference SO-04/Cases/1 SO-04/Cases/2 SO-04/Explore/1
fam-gap|9|P|Women and men: closing the gap|SO-03 SO-04
fam-custom|9|A|Women and men: custom and authority|SO-12
fam-gender|9|P|Sex and gender: records, prisons, sports|SO-06 SO-07
fam-life|9|P|Abortion and assisted dying|SO-01 SO-02
com-ties|10|A|Ties you did not choose|BE-01
com-kin|10|P|Helping: family or strangers|BE-02 T13
com-abroad|10|S|Helping: here or abroad|BE-03 BE-04
com-poor|10|P|Poverty: who should help|CU-10 CU-09
com-worth|10|A|Equal worth and equal rights|BE-16 C4a.a C4a.b
com-repair|10|S|Repairing past racial exclusion|C4b.a
com-moral|10|P|Traditional morals: what government does|CU-06 C3a.c/Common/1
com-stand|10|P|Social standing and local groups|CU-08 CU-11
nat-loyal|11|P|Your country: loyalty and attachment|BE-05 C8.a
nat-self|11|P|Nations that want to rule themselves|BE-06
nat-belong|11|P|Belonging: who is American|BE-13 BE-17/D08b/membership
nat-citizen|11|P|Citizenship: how people get it|BE-12 CU-04/D07g/birth
nat-culture|11|P|Language, religion and national culture|BE-14
nat-custom|11|P|Different customs: newcomers and others|BE-15
nat-future|11|A|The country you want in thirty years|C8.b C8.c
mig-number|12|P|Immigration: how many people|BE-07 BE-08 T14
mig-count|12|P|Immigration: what should count|BE-09
mig-refuge|12|P|Refugees: what we owe them|BE-10
mig-long|12|P|Immigrants who have lived here for years|BE-11
mig-threat|12|P|Living here but born elsewhere|BE-17 BE-18
int-rule|13|A|World rules: when we are outvoted|W1.a W1.b
int-ally|13|S|Allies: promises and attacks|W2a.b W2a.c
int-deter|13|P|Defense and nuclear weapons|W2a.a W2a.d
int-kill|13|S|Force abroad: stopping mass killing|W2b.a W2b.b W2b.c/Common/2
int-start|13|P|Force abroad: when to start|W2b.c
env-cost|14|P|Nature: what you would pay to protect it|EN-01/Common/1 EN-01/Explore/1 EN-01/Cases/1 EN-01/Cases/2 EN-01/D07/general-cost EN-06
env-need|14|S|Nature against human needs|EN-01/Clarify/1 EN-09/D08/habitat EN-04
env-why|14|A|Nature: why care for it|EN-05
env-moral|14|A|Animals, species and moral worth|EN-03
env-land|14|P|Forests and wild land|EN-08
pol-law|15|P|Pollution: fees and lawsuits|EN-02/Common/2 EN-02/Common/2/Preference EN-02/Common/3 EN-02/Common/3/Preference EN-02/D07/tradable-permits
pol-tool|15|P|Pollution: limits and other tools|EN-02 S1.f
pol-first|15|P|Environment: causes and priorities|EN-07.D EN-07.N EC-14/D07g/innovation
pol-grow|15|A|Economic growth: how much is enough|EN-09
pol-proof|15|S|New technology: how much proof|EN-11
pol-tech|15|P|Four technologies to judge|EN-12
eth-law|16|A|Religion and making laws|C3a.a
eth-christ|16|A|Christian teaching and public life|C3a.d C3a.c
eth-court|16|P|Religion: offices and courts|C3a.b C3b.a C3b.b C4a.c
eth-value|16|A|Right and wrong|PH-01 PH-02 CU-07.D
chg-old|17|A|Tradition: how much weight it gets|CU-01 CU-02
chg-pace|17|S|Reform: how fast and how much|PH-03
chg-econ|17|P|The economic system: keep or replace|PH-04 EC-16/D07g/transition EC-16/D07g/endpoint
chg-route|17|P|Economic change: how to get there|EC-24 EC-23
chg-gov|17|P|The system of government: keep or replace|PH-05 PH-06 S5a.e
chg-inst|17|A|Schools, family and other institutions|PH-07 PH-08
chg-break|17|A|Changing the system: which routes|S6.a
chg-means|17|A|Protest and force: what is justified|S6.b S6.c
'''
# pairs of modules where the second leans on the first
AFTER=[('sta-duty','sta-obey'),('own-mix','own-who'),('mkt-remedy','mkt-merge'),('tax-rich','tax-who'),('fam-gap','fam-hire'),('int-start','int-kill'),('chg-route','chg-econ'),('chg-break','chg-gov'),('chg-means','chg-break'),('sta-compel','sta-need'),('sta-step','sta-free'),('law-goal','law-desert'),('mig-threat','mig-number'),('env-need','env-cost'),('pol-tool','pol-law'),('lim-state','lim-school'),('int-ally','int-deter'),('nat-custom','nat-belong'),('pub-vote','pub-goal')]
# questions the code now adds after everything else, and the root they should follow
INLINE={'BE-01/P87/sustain':'BE-01/D08/identity','S1.b/P87/duty':'S1.b/Common/1','W2b.c/P87/purposes':'W2b.c/D07e/threshold'}
import json,re
M='/home/claude/qb/main2/src/';C='/home/claude/qb/pass2/'
old=json.load(open(M+'lib/d8/bank.generated.json'))['roots'];idx={s:i for i,s in enumerate(old)}
ns={};exec(open(C+'design.py').read(),ns);GRIDS=ns['GRIDS'];CARD=ns['CARD']
CHAP=[c['name'] for c in json.load(open(M+'app/d8/genome-readings.json'))['chromosomes']]
MODS=[];rows=[l.split('|') for l in RAW.strip().split('\n')];named={s for r in rows for s in r[4].split() if s in idx}
NP={'P3':'N1','P4':'N2','P8':'N3','P1':'N4','P7':'N5','P10':'N6'}
def order_inside(own):
    own=list(own)
    def block(after,new):
        g=next((x[1] for x in GRIDS if after in x[1]),[after]);own[:]=[s for s in own if s not in new];i=max(own.index(s) for s in g if s in own);own[i+1:i+1]=new
    for g in GRIDS:
        r=[s for s in g[1] if s in own]
        if len(r)>1: at=min(own.index(s) for s in r);rest=[s for s in own if s not in r];k=sum(s not in r for s in own[:at]);rest[k:k]=r;own[:]=rest
    P={'P2':'S5b.a/Common/1','P6':'S5b.a/Common/2','P9':'EC-12/Clarify/1','P5':'CU-05/Common/1'}
    for k,v in CARD.items():
        a,b=(v[1],v[0]) if k=='BE-03' else v[:2]
        if a not in own: continue
        if k in NP: own[:]=[s for s in own if s not in(NP[k],b)];i=own.index(a);own[i:i+1]=[NP[k],a,b]
        elif k in P: block(P[k],[a,b])
        elif v[4] and v[4] in own: block(v[4],[a,b])
        elif k=='BE-03': block('BE-03/Common/1',[a,b])
        else: own.remove(b);own.insert(own.index(a)+1,b)
    if 'EC-12/Common/1' in own: own.remove('EC-12/Common/1');own.insert(0,'EC-12/Common/1')
    if 'N6' in own and 'S2.c/Common/1' in own: own.sort(key=lambda s:0 if s.startswith('S2.c') else 1)
    return own
taken=set()
for r in rows:
    o=[]
    for t in r[4].split():
        o+= [t] if t in idx else [s for s in old if s.split('/')[0]==t and s not in named]
    assert o,r; assert not taken&set(o),(r[0],taken&set(o)); taken|=set(o)
    assert len(r[3])<60,r
    MODS.append(dict(id=r[0],chapter=int(r[1]),weight=r[2],lead=r[3],roots=order_inside(o)))
assert taken==set(old),(set(old)-taken)
if __name__=='__main__': print(len(MODS),'modules'); import collections;print(collections.Counter(m['chapter'] for m in MODS)); print([(m['id'],m['roots']) for m in MODS if m['id'] in('lim-check','civ-protest','tax-jobless','sta-compel','own-who','com-abroad','chg-econ')])
