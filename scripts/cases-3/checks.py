"""Every change to the code of the scorer, as (file, old text, new text, cards, reason). `build_scorer.py` applies them
to a copy of the frozen scorer. Each old text must occur exactly as often as the last field says (once by default)."""

ANY = 'any'  # replace every occurrence; the build still fails if there is none

# The hand-written checks read `a.old`, the view in older.py. Rules and their evidence read the answers as given.
OLD_VIEW = ['repair07.py', 'release_rules.py', 'review_j.py', 'score_k.py', 'rc1.py', 'rc1_calibration.py', 'rc2.py',
            'rc2b.py', 'rc2c.py', 'rc2d.py', 'rc3.py', 'rc3b.py', 'rc4.py', 'rc4b.py', 'draft08.py', 'boundaries.py',
            'engine.py', 'score88.py', 'score89.py', 'collective.py', 'systems.py']

PATCHES = [
    # ---- The engine fault: an answer against a typical belief helped a tradition pass "enough typical beliefs answered".
    ('stable_score.py',
     "    anchor=any(newkeys[i]['quality']=='full' and seen[i][0]==1 for i in tiers['Core'])\n",
     "    # Only supported typical beliefs count toward the quarter a tradition needs.\n"
     "    backed={i:(v if v is not None and v>=.65 else None,slots) for i,(v,slots) in seen.items()}\n"
     "    supported=aggregate(tiers['Typical'],backed,used,newkeys)[1]\n"
     "    anchor=any(newkeys[i]['quality']=='full' and seen[i][0]==1 for i in tiers['Core'])\n",
     'D1', 'An answer against a profile can no longer raise it to a full match.'),
    ('stable_score.py', 'viable=cc>=.5 and tc>=.25 and', 'viable=cc>=.5 and supported>=.25 and', 'D1', 'The same.'),

    # ---- "strategic!" in a rule: that box ticked and no other.
    ('candidate.py', "  return bool(vs.intersection(v)) if isinstance(v,list) else v in vs\n yes,no=",
     "  return bool(vs.intersection(v)) or len(v)==1 and v[0]+'!' in vs if isinstance(v,list) else v in vs\n yes,no=", '124', 'Only for defense.'),
    ('build.py', "  return bool(vs.intersection(v)) if isinstance(v,list) else v in vs\n return [{k for g",
     "  return bool(vs.intersection(v)) or len(v)==1 and v[0]+'!' in vs if isinstance(v,list) else v in vs\n return [{k for g", '124', 'The same.'),
    ('build.py', "rule[key]=[[[k,sorted(v)] for k,v in g] for g in side]",
     "rule[key]=[[[k,sorted(c.rstrip('!') for c in v)] for k,v in g] for g in side]", '124', 'The published rule names the answer itself.'),
    ('repair07.py', "   assert codes<=set(lookup[k]['ids']),(k,codes)",
     "   assert {c.rstrip('!') for c in codes}<=set(lookup[k]['ids']),(k,codes)", '124', 'The same.'),

    # ---- A box that older checks do not know counts for nothing there, as an unknown single answer already did.
    ('policy.py', "by[k][1][x] for x in v", "by[k][1].get(x,'') for x in v", 'all', 'New boxes do not stop scoring.'),
    ('release.py', "by[k][1][x] for x in v", "by[k][1].get(x,'') for x in v", 'all', 'The same.'),

    # ---- Speech cases (568, 570): the named answers, the criticism question, and nobody left without a value to average.
    ('candidate.py', " if v in ('a','sa','protect','binding'):return 1", " if v in ('a','sa','protect','safety_only','binding'):return 1", '568', 'Stopping a speaker only for danger protects speech.'),
    ('candidate.py',
     "  d=values(a,[200,350,544,545])\n  v=mean(d)\n  if x['id']=='AUTH.9':v=1-v\n",
     "  d=values(a,[200,350,544,545])\n"
     "  if x['id']!='AUTH.9' and a.get('S2.a/D07e/regeneration') in ('a','sa'):d.append(0)\n"
     "  if d:\n   v=mean(d)\n   if x['id']=='AUTH.9':v=1-v\n", '568, 570', 'Skipping both paired cases no longer stops scoring.'),

    # ---- Where a code-bound rule is replaced by the one in rules.txt.
    ('release_rules.py', " if adjust is not None:adjust(p,a,keys,ids)\n",
     " if adjust is not None:adjust(p,a,keys,ids)\n"
     " for i,edit in final.items():\n  if i in keys:keys[i]=dict(keys[i],**edit)\n", 'all', 'The rule in rules.txt is the one that runs.'),
    ('release_rules.py', "P = TABLES['candidate.P']\n", "P = TABLES['candidate.P']\nfinal = TABLES['cases3.final']\n", 'all', 'The same.'),
    ('review_j.py',
     "  bind('LL.1','S1.d.body/Common/1=disagree AND S1.d.labor/D07j/control=agree','S1.d.body/Common/1=agree OR S1.d.labor/D07j/control=disagree',quality='full')",
     "  bind('LL.1',*dedicated['LL.1'],quality='full')", 'military-draft', 'Allowing a draft counts against control of one’s own person.'),
    ('review_j.py', "base = TABLES['rc3.base']\n", "base = TABLES['rc3.base']\ndedicated = TABLES['cases3.dedicated']\n", 'military-draft', 'The same.'),

    # ---- Direct democracy (485, 488).
    ('release.py', "  if no(491):return shared('Some binding votes are favored, but regular public lawmaking is rejected.',488,491)\n",
     "  if no(491):return shared('Some binding votes are favored, but regular public lawmaking is rejected.',488,491)\n"
     "  if yes(491):return limited('You would have legislators make most laws and let voters decide some by binding vote. That includes voting to undo a law.',488,491,permit=['DD.1'])\n",
     '485, 488', 'Support for using votes often no longer establishes a binding vote by itself.'),

    # ---- Third Way, Democratic socialism, Capitalism, Mutualism.
    ('release.py', "(isof(539,'2') or isof(537,'3') or isof(141,'235') or isof(81,'23'))", "(isof(539,'2') or isof(537,'3') or isof(141,'25') or isof(81,'23'))",
     '139', 'After ten blocked years, strikes are a democratic socialist answer.'),
    ('rc3b.py', "  if main not in ('elected','shared') or ", "  if main not in ('elected','shared','unions','alternatives') or ", '139', 'So is building alternatives.'),
    ('rc3b.py', " if p=='ECON.01' and a.old.get('EC-22/Common/1')=='open':\n  return change('Allows wages without prescribing dependence on them.')\n", '',
     '134', 'Leaving wage work to free choice does not limit Capitalism.'),
    ('rc3.py', "a.old.get('EC-22/Common/1') in ('normal','open')", "a.old.get('EC-22/Common/1') in (None,'skip','unsure','normal')",
     '134', 'The same: no goal counts for nothing, as a skipped question does.'),
    ('collective.py', "v(67) in ('work','market')", "v(67) in ('work','market','market_labor')", '66', 'Earning from your own work in a market is the mutualist answer.'),

    # ---- Conservatism.
    ('rc4b.py', "  if p=='CULT.01' and a.old.get('CU-01/Common/1')=='weighed' and z['label']=='tradition':\n"
     "   return qualify('Gives some weight to longstanding custom but does not take survival as strong evidence.')\n", '',
     '353', 'Giving custom some weight no longer limits Traditional conservatism.'),
    ('rc3.py', "  contrary=any(a.old.get('CU-06/Repair/'+k) in ('opposed','reluctant') for k in ('Schooling','Funding','Example'))\n"
     "  if contrary or no('CU-01/Clarify/1') or no('CU-01/D07h/presumption') or a.old.get('CU-06/Common/1')=='private':\n",
     "  contrary=any(a.old.get('CU-06/Repair/'+k) in ('opposed','reluctant') for k in ('Schooling','Funding','Example'))\n"
     "  if no('CU-01/D07h/presumption') or a.old.get('CU-06/Common/1')=='private':\n",
     '354, 375, 376, 377', 'The mediation board and the three ways of promoting morals are no longer vetoes.'),
    ('rc3.py', "  if not z['show'] and inherited and applications>=2 and (public or religious):\n",
     "  if z['show'] and contrary:\n   return limited('You oppose at least one of three ways government could promote traditional morals: officials speaking up for them, grants to programs, or teaching them in public schools.')\n"
     "  if not z['show'] and inherited and applications>=2 and (public or religious):\n", '375, 376, 377', 'Refusing one of the three ways qualifies the match.'),

    # ---- Communitarianism (693): one town's theater is evidence, not a requirement.
    ('engine.py', " elif p=='CULT.08':\n  show('Public support for community institutions',699);show('Formative ties and duties',242,241)\n"
     "  if not (yes(699) and yes(242) and yes(241)):limit('Formative ties, duties and public support are not all established.')\n", '',
     '693', 'The town theater no longer decides the match.'),

    # ---- Military restraint (691, 695): skipping a question is not an answer against the profile.
    ('engine.py', "  if not yes(697) or ans(701) not in ('never','defense','rare'):limit(",
     "  if not yes(697) or ans(701)=='broad':limit(", '691', 'Skipping the question on purposes counts for nothing.'),

    # ---- Philosophical anarchism (532, 533, 694, 704): one rule for the four cards.
    ('engine.py',
     "  v={'none':1,'yes':-1}.get(ans(700))\n"
     "  replace('No general political obligation',[(700,v)],'General duty is separate from the mere passage of a law.')\n"
     "  show('Enactment alone',535);show('General obligation',700)\n"
     "  if v!=1:limit('Denial of a general duty is unconfirmed.')\n"
     "  elif no(535):t['grade']='full'\n"
     "  elif yes(535):limit('The enactment answer conflicts with the general answer.')\n",
     "  # Law as such creates no duty, and no government has the right to be obeyed: either none can, or none today does.\n"
     "  law={'no':1,'always':-1,'limits':-1}.get(ans(535))\n"
     "  right={'none':1,'yes':-1}.get(ans(OWN_GOVERNMENT))\n"
     "  any_today={'none':1,'yes':-1}.get(ans(700)) if ans(OWN_GOVERNMENT)=='not_mine' else None\n"
     "  v=right if right is not None else any_today\n"
     "  replace('No duty to obey the law as such, and no government with a right to be obeyed',\n"
     "   [(535,law),(OWN_GOVERNMENT,right),(700,any_today)],'Your answer on when breaking a law is wrong can support this view, but does not decide it.')\n"
     "  show('Law as such',535);show('Your own government',OWN_GOVERNMENT,700);show('When breaking a law is wrong',WHEN_WRONG)\n"
     "  if law==1 and v==1:t['grade']='full'\n"
     "  elif -1 in (law,v):limit('You say there is a duty to obey the law, or that some government has a right to be obeyed.')\n"
     "  else:limit('This view has two parts: that the law as such creates no duty, and that no government has a right to be obeyed. Your answers do not settle both yet.')\n",
     '532, 533, 694, 704', 'One rule: no duty to obey the law as such, and no government with a right to be obeyed.'),
    ('engine.py', "profiles = TABLES['engine.profiles']\n",
     "profiles = TABLES['engine.profiles']\nOWN_GOVERNMENT = TABLES['cases3.numbers']['NEW/duty-own-government']\n"
     "WHEN_WRONG = TABLES['cases3.numbers']['S1.b/Clarify/1']\nCANCELED = TABLES['cases3.numbers']['NEW/break-canceled-elections']\n", '532', 'The same.'),
    ('score89.py',
     " elif p=='AUTH.PH' and v(700)=='consent' and d(535) and v(530)=='denied' and v(533)=='personal':\n"
     "  change('You deny authority over nonconsenting people and recognize obligations based on personal agreement.',530,533,535,700)\n", '',
     '694', 'The answer this route read is gone.'),

    ('boundaries.py', "'The proposed end state retains compulsory government power.', ['S1.c/Common/1']", "'The proposed end state retains compulsory government power.', ['S1.c/D08/state']",
     '536', 'Names the question that settles it.'),

    # ---- Revolutionary: a break once elections are canceled is not a rejection of every break.
    ('engine.py', "   if not ends:limit('A preferred break alone does not establish a current replacement goal.')\n",
     "   if not ends:limit('A preferred break alone does not establish a current replacement goal.')\n"
     "   elif no(645) and no(CANCELED):limit('You would most like to see a break with the constitution, but say it could not be justified, even against a government that canceled elections.')\n",
     'break-canceled-elections', 'The replaced claim keeps the opposing answers of OUT.10.555.'),

    # ---- Civil libertarianism's route to Qualified (572): the viewpoint question alone now shows protected assembly.
    ('score89.py', "isinstance(v(578),list) and set(v(578)) & {'safety','access','protected'} and 'viewpoint' not in v(578) and ", '',
     '572', 'The old checklist is gone. The viewpoint question, already in this route, covers it.'),
    ('score89.py', "align. Offensive political expression remains unresolved.',575,577,578,581,", "align. Offensive political expression remains unresolved.',575,577,581,", '572', 'The same.'),
    ('engine.py', "show('Press and association',577,578,581,582)", "show('Press and association',577,581,582)", '572', 'The same.'),

    # ---- After the first blind test: checks that kept textbook holders from their own profile.
    ('rc2c.py', " if p=='ECON.17' and z.get('core')==1 and", " if p=='ECON.17' and not z['show'] and z.get('core')==1 and",
     'blind test', 'This route may raise Third Way to qualified. It must not lower a full match.'),
    ('candidate.py', "   if x['id']=='AUTH.9':v=1-v\n", "   if x['id']=='AUTH.9':v=1. if yes and not no else 1-v\n",
     'blind test', 'Silencing only the other side is not tolerance, so it does not count against restricting dissent.'),
    ('release.py', " if p=='AUTH.REST' and isof(404,'1') and (isof(405,'23') or isof(407,'23')):",
     " if p=='AUTH.REST' and isof(404,'1') and ('unavailable' in (a.old.get('O5.c/Common/1'),a.old.get('O5.c/Clarify/1'))):",
     'blind test', 'Giving the owner the final say, or asking the offender to take part, is more of the same belief and not less.'),
    ('release.py', "not (isof(404,'1') and isof(405,'1') and isof(407,'1'))",
     "not (isof(404,'1') and a.old.get('O5.c/Common/1') in ('voluntary','decides') and a.old.get('O5.c/Clarify/1') in ('voluntary','required'))",
     'blind test', 'The same.'),
    ('rc2b.py', " if p=='AUTH.REST' and a.old.get('O5.c/Clarify/1')=='required':\n"
     "  return change('Voluntary participation for victims but compulsory participation for offenders.',True)\n", '', 'blind test', 'The same.'),
    ('rc3.py', " if p in ('AUTH.CL','CULT.02') and a.old.get('EC-01/Common/1/Detail')=='open':", " if p=='CULT.02' and a.old.get('EC-01/Common/1/Detail')=='open':",
     'blind test', 'ECON.02.552 now says when that answer counts.'),
    ('release.py', "if p=='ECON.01' and not isof(7,'123'):",
     "if p=='ECON.01' and not isof(7,'123') and not (a.old.get('EC-01/Common/1/Detail')=='open' and a.get('EC-01/Common/1')=='glad' and a.old.get('EC-04/D07b/main-recipient')=='owners'):",
     'blind test', 'The same for Capitalism.'),
    ('rc3.py', " if p=='ECON.01' and has('EC-04/Common/1','1','3'):", " if p=='ECON.01' and has('EC-04/Common/1','1','3') and a.old.get('EC-04/D07b/main-recipient')!='owners':",
     'blind test', 'Someone who gives most profit to owners may still grant workers a fair claim to some.'),
    ('rc3.py', " if p=='ECON.16' and a.old.get('EC-14/Common/1')!='rules':", " if p=='ECON.16' and a.old.get('EC-14/Common/1') not in ('rules','general'):", 'blind test', 'The same as ECON.16.1170.'),
    ('rc3.py', " if p=='OUT.05' and a.old.get('EN-05/D07/main-reason') in ('god','inheritance','nature'):", " if p=='OUT.05' and a.old.get('EN-05/D07/main-reason')=='nature':",
     'blind test', 'A duty to God or to past generations can be a reason to use resources so that they last.'),
    ('score88.py', "  if ok:\n", "  if ok and not t.get('weak') and not t.get('direct'):\n", 'blind test',
     'A special route to qualified does not pass over an answer against a defining belief.'),
    ('release.py', "  if (weak|missing)-set(permit):return remain()\n",
     "  if (weak|missing)-set(permit):return remain()\n"
     "  # Nor does it pass over common beliefs that are mostly opposed. The general rule asks for at least half.\n"
     "  if z.get('breadth') and z.get('wider',1)<.5:return remain()\n", 'blind test', 'The same for the common beliefs of a tradition.'),
    ('release.py', "tick(77,'1') and isof(81,'24'):", "tick(77,'1') and isof(81,'4'):", 'blind test',
     'Leaving care and schooling to mutual-aid groups goes against a defining belief of Progressivism.'),
    # ---- After the independent review.
    ('stable_score.py', "            if v>0:flags.append(i)\n", "            if v>0 and x['role']=='Core':flags.append(i)\n",
     'review C1a', 'A common belief that is half supported no longer costs more than one that is rejected.'),
    ('candidate.py', "   if v>0:flags.append(i)\n", "   if v>0 and role=='Core':flags.append(i)\n", 'review C1a', 'The same.'),
    ('candidate.py', "else [(41,['a','sa']),(42,['d','sd']),(388,['d','sd'])])", "else [(41,['a','sa']),(42,['d','sd'])])",
     'review C2', 'Only an explicit claim of unequal worth or unequal voting rights by race is a finding. The question on police protection is not.'),
    ('rc3.py', " if p=='CULT.02' and a.old.get('CU-01/D07b/main-reason') in ('knowledge','unity','loyalty'):\n"
     "  return limited('Recognizes constitutional safeguards but gives a different primary reason for retaining institutions.')\n", '',
     'review S6', '“They carry lessons tested over time” is the classic conservative reason.'),
    ('release.py', " if p=='AUTH.INT' and isof(673,'12') and (isof(673,'2') or yes(672) or no(668)):", " if p=='AUTH.INT' and isof(673,'1') and (yes(672) or no(668)):",
     'review S8', '“Except when a vital national interest is at stake” keeps a veto. It counts for National sovereignty only.'),
    ('draft08.py', "  if yes(slots['identity']) and get('BE-01/Common/2')=='chosen' and z.get('extra',0)>=2:\n   return qualify('Inherited identity and unchosen duty are explicit. Chosen ties matter most and birth alone need not imply extra duties.')\n", '', 'review C1', 'Ties a person chose go against the defining belief, so they open no route to a match.'),
    ('score89.py', " elif p=='AUTH.PAT' and v(606)=='relevant' and y(608) and y(609):", " elif p=='AUTH.PAT' and v(606) in ('relevant',None) and y(608) and y(609):",
     'review C1', 'The narrow finding rests on the two cases. Leaving the general question open does not take it away.'),
    ('export89.py', "from .score88 import revise as revise\n", "from .score88 import revise as revise\nfrom . import rebuilt as rebuilt\nfrom ._model import TABLES\nFAMILY={i:r['family'] for i,r in TABLES['rc3.base'].items()}\n", 'review C1d', 'Two rules on one belief count once.'),
    ('export89.py', " return {p:adjust(p,a,revise(p,evaluate(p,a,b)[0],tests)) for p in r.P}",
     " out={p:adjust(p,a,revise(p,evaluate(p,a,b)[0],tests)) for p in r.P}\n"
     " # Populism: all three defining beliefs supported is a full match.\n"
     " q=out['AUTH.POP']\n"
     " if q['grade']=='scoped' and set(q['split']['support'])>={'POP.1','POP.2','POP.3'} and not q['split']['oppose']:q['grade']='full'\n"
     " # Below a match there is one question: are more defining beliefs supported than opposed? The checks above act on would-be matches\n"
     " # only, so without this a further rejection could lift \"not a match\" to \"shared beliefs\".\n"
     " for z in out.values():\n"
     "  if z.get('kind')=='profile' and z['grade'] in ('hidden','shared') and z.get('split') is not None:\n"
     "   both=set(z['split']['support'])&set(z['split']['oppose'])\n"
     "   yes,no=({FAMILY.get(i,i) for i in z['split'][k] if i not in both} for k in ('support','oppose'))\n"
     "   z['grade']='shared' if len(yes-no)>len(no) else 'hidden'\n"
     " out.update({p:rebuilt.score(p,a) for p in rebuilt.RULES})\n"
     " return out", 'blind test, review C1d', 'It was capped at a narrow finding.'),

    # ---- Text that was stored with the wrong character set.

    # ---- Every defining belief has to be supported for a full match. The matching step reads this list.
    ('build.py', " row['publishable']=row['observed']>=2 and", " settled={}\n for i,x in keys.items():\n  if x['role']=='Core':settled.setdefault(x['family'],{})[i]=seen[i][0]\n"
     " row['unsettled']=[next(iter(v)) for v in settled.values() if 1 not in v.values() or any(x is not None and x<1 for x in v.values())]\n"
     " row['publishable']=row['observed']>=2 and", 'owner', 'One belief of three is not a match, and two of three is not a full one.'),
    # ---- Round four: a secular case for family policy does not turn on letting others argue from faith.
    ('score_k.py', " AND C3a.a/Repair/OfficialGrounds=disagree AND C3a.a/Common/1=agree'", " AND C3a.a/Repair/OfficialGrounds=disagree'", 'source check', 'A separate belief.'),
]
