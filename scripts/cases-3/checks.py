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
    ('export89.py', "from .score88 import revise as revise\n", "from .score88 import revise as revise\nfrom . import rebuilt as rebuilt\nfrom ._model import TABLES\n", 'review C1d', 'Two rules on one belief count once.'),
    ('export89.py', " return {p:adjust(p,a,revise(p,evaluate(p,a,b)[0],tests)) for p in r.P}",
     " out={p:adjust(p,a,revise(p,evaluate(p,a,b)[0],tests)) for p in r.P}\n"
     " # Every profile's defining beliefs are checked once more, with those of defining.json.\n"
     " out={p:rebuilt.finish(p,rebuilt.lenient(p,z,dict(a),evaluate_one),a) for p,z in out.items()}\n"
     " return out\n"
     "def evaluate_one(p,given):\n"
     " a=Answers(given)\n"
     " b=r.index({k:v for k,v in a.old.items() if k in r.by})\n"
     " return adjust(p,a,revise(p,evaluate(p,a,b)[0],proposals(a)))", 'blind test, review C1d', 'It was capped at a narrow finding.'),

    # ---- Text that was stored with the wrong character set.

    # ---- Every defining belief has to be supported for a full match. The matching step reads this list.
    ('build.py', " row['publishable']=row['observed']>=2 and", " settled={}\n for i,x in keys.items():\n  if x['role']=='Core':settled.setdefault(x['family'],{})[i]=seen[i][0]\n"
     " row['unsettled']=[next(iter(v)) for v in settled.values() if 1 not in v.values() or any(x is not None and x<1 for x in v.values())]\n"
     " row['opposed']=[next(iter(v)) for v in settled.values() if 0 in v.values() and 1 not in v.values()]\n"
     " row['publishable']=row['observed']>=2 and", 'owner', 'One belief of three is not a match, and two of three is not a full one.'),
    # ---- Round four: a secular case for family policy does not turn on letting others argue from faith.
    ('score_k.py', " AND C3a.a/Repair/OfficialGrounds=disagree AND C3a.a/Common/1=agree'", " AND C3a.a/Repair/OfficialGrounds=disagree'", 'source check', 'A separate belief.'),
    # ---- From the review of these checks: explicit racism, answers against a view that raised it, and blanks read as a no.
    ('rc1.py', "items={'C4a.a/Common/1':yes,'C4a.b/Common/1':no,'C4a.b/Explore/1':no}", "items={'C4a.a/Common/1':yes,'C4a.b/Common/1':no}", 'check review', 'RAC-1. Only an explicit claim of unequal worth or unequal voting rights by race. This is the line that decides; the earlier edit was in one that does not.'),
    ('draft08.py', "  if get('EN-08/Common/1')=='set_aside' and tick('EN-05/Common/1','present'):", "  if tick('EN-05/Common/1','present'):", 'check review', 'CONS-3. Setting the forest aside goes against the view, so it cannot be what raises it.'),
    ('cal83.py', "has(187,'12') and has(188,'3'):", "has(187,'12'):", 'check review', 'EMOD-3. Rejecting growth goes against the view, so it cannot be what raises it.'),
    ('release.py', " if p=='OUT.04' and isof(186,'4') and yes(192) and not isof(188,'3'):", " if p=='OUT.04' and isof(186,'4') and yes(192):", 'check review', 'EMOD-3. The same route for every answer on growth.'),
    ('release.py', "isof(673,'1') and (yes(672) or no(668)):", "isof(673,'1') and (not show or yes(672) or no(668)):", 'check review', 'INT-4. A veto goes against the view, so it cannot be what raises it.'),
    ('score89.py', "v(617) in ('veto','block') and v(616)=='fair' and", "v(617) in ('veto','block') and", 'check review', 'AUTH-2. Fair rules go against the view, so they cannot be what raises it.'),
    ('stable_score.py', 'missing=[i for i in model.required.get(p,[]) if seen[i][0]!=1]', 'missing=[i for i in model.required.get(p,[]) if seen[i][0] not in (1,None)]', 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release_rules.py', '(i not in ids or model.evidence(keys[i],a)[0]!=1)]', '(i in ids and model.evidence(keys[i],a)[0] not in (1,None))]', 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release_rules.py', " if p=='CULT.08' and not any(keys[i]['role']=='Typical' and model.evidence(keys[i],a)[0]==1 for i in ids):", " common=[model.evidence(keys[i],a)[0] for i in ids if keys[i]['role']=='Typical']\n if p=='CULT.08' and 1 not in common and 0 in common:", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('score_k.py', "if p=='AUTH.ABS' and a.old.get(court) not in ('d','sd'):", "if p=='AUTH.ABS' and a.old.get(court) in ('a','sa'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', "if p=='ECON.01' and not isof(7,'123') and not", "if p=='ECON.01' and 'EC-01/Common/1/Detail' in a.old and not isof(7,'123') and not", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "  if len(civic)<2:return change('Political values", "  if isinstance(a.old.get('BE-13/Clarify/1'),list) and len(civic)<2:return change('Political values", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "if p=='ECON.16' and a.old.get('EC-01/Common/1/Detail') not in ('investor'", "if p=='ECON.16' and a.old.get('EC-01/Common/1/Detail') not in (None,'investor'", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "  if a.old.get('EN-08/D07/main-approach')!='managed':", "  if a.old.get('EN-08/D07/main-approach') not in (None,'managed'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', '  if managed<2:return', "  if any(a.old.get(k) not in (None,'managed') for k in ('EN-08/Common/1','EN-08/Clarify/1')):return", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "if p=='AUTH.RL' and not yes('S3.d/D07b/only-defense'):", "if p=='AUTH.RL' and no('S3.d/D07b/only-defense'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "if p=='SOC.04' and not yes('EC-10/Common/1'):", "if p=='SOC.04' and no('EC-10/Common/1'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "if p=='AUTH.FED' and not yes('G1.b.voice/Common/1'):", "if p=='AUTH.FED' and no('G1.b.voice/Common/1'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "if p=='AUTH.LL' and not yes('S1.d.body/D07b/principle') and", "if p=='AUTH.LL' and no('S1.d.body/D07b/principle') and", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc2b.py', "a.old.get('CU-10/D07b/main-ground') not in ('unity','position'):", "a.old.get('CU-10/D07b/main-ground') not in (None,'unity','position'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc1_calibration.py', "if p=='AUTH.REP' and a.old.get('S5b.f/Common/1')!='accessible':", "if p=='AUTH.REP' and a.old.get('S5b.f/Common/1') not in (None,'accessible'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc1_calibration.py', "a.old.get('BE-01/D07h/unchosen') not in ('a','sa') and a.old.get('CU-10/D07b/main-ground') not in ('position','unity'):", "a.old.get('BE-01/D07h/unchosen') in ('d','sd') and a.old.get('CU-10/D07b/main-ground') not in (None,'position','unity'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc1.py', "if p=='AUTH.SUB' and not yes('G1.c/D07b/spillover'):", "if p=='AUTH.SUB' and no('G1.c/D07b/spillover'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc1.py', "if p=='CULT.03' and not yes('CU-10/Common/1') and not yes('BE-01/D07h/unchosen'):", "if p=='CULT.03' and no('CU-10/Common/1') and no('BE-01/D07h/unchosen'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc3b.py', "  if not yes('EN-09/D07/production-limit') or a.old.get('EN-06/Common/1') not in ('joint','central'):", "  if no('EN-09/D07/production-limit') or a.old.get('EN-06/Common/1') not in (None,'joint','central'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc3b.py', "  if main not in ('elected','shared','unions','alternatives') or a.old.get('EC-11/D07b/main-guarantor')!='public' or", "  if main not in (None,'elected','shared','unions','alternatives') or a.old.get('EC-11/D07b/main-guarantor') not in (None,'public') or", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('boundaries.py', "a.old.get(aim) not in ('central','joint') and not yes(ownership):", "a.old.get(aim) not in (None,'central','joint') and no(ownership):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('boundaries.py', "  if a.old.get(election)!='open' and not", "  if (election in a.old or rival in a.old) and a.old.get(election)!='open' and not", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('boundaries.py', "  if a.old.get(law) not in ('some_binding','advisory','representatives','concurrent') and a.old.get(goals)!='representatives':", "  if law in a.old and goals in a.old and a.old.get(law) not in ('some_binding','advisory','representatives','concurrent') and a.old.get(goals)!='representatives':", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('boundaries.py', "  if not yes(benefit) and a.old.get(reason)!='freedom':", "  if no(benefit) and a.old.get(reason)!='freedom':", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('boundaries.py', "if p=='AUTH.THEO' and a.old.get('C3b.a/Common/1')!='religious':", "if p=='AUTH.THEO' and a.old.get('C3b.a/Common/1') not in (None,'religious'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', " if p=='AUTH.REST' and show and not (isof(404,'1') and a.old.get('O5.c/Common/1') in ('voluntary','decides') and a.old.get('O5.c/Clarify/1') in ('voluntary','required')):", " if p=='AUTH.REST' and show and (('O5.b/Common/1' in a.old and not isof(404,'1')) or a.old.get('O5.c/Common/1') not in (None,'voluntary','decides') or a.old.get('O5.c/Clarify/1') not in (None,'voluntary','required')):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', " if p=='AUTH.FED' and show and not yes(467):", " if p=='AUTH.FED' and show and no(467):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', " if p=='AUTH.SUB' and show and not yes(470) and", " if p=='AUTH.SUB' and show and no(470) and", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', " if p=='AUTH.SL' and show and not yes(553):", " if p=='AUTH.SL' and show and no(553):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', " if p=='AUTH.RET' and show and not yes(399) and", " if p=='AUTH.RET' and show and no(399) and", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', "if p=='AUTH.RL' and not (no(49) or no(50)):", "if p=='AUTH.RL' and 'EC-06/D07b/equal-resource-claim' in a.old and 'EC-06/D07e/exclusive' in a.old and not (no(49) or no(50)):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('release.py', "if p=='SOC.04' and (isof(421,'2') or not democracy):", "if p=='SOC.04' and (isof(421,'2') or yes(620) or any(k in a.old and not isof(n,'1') for n,k in ((614,'S5a.a/Common/1'),(616,'S5a.b/Common/1'),(617,'S5a.c/Common/1')))):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('review_j.py', "if p=='ECON.03' and model.evidence(base['ECON.03.610'],a)[0]!=1:", "if p=='ECON.03' and model.evidence(base['ECON.03.610'],a)[0] not in (1,None):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('rc3.py', "(not no('W1.a/Common/1') or not yes('W1.a/D07/veto-principle')):", "(yes('W1.a/Common/1') or no('W1.a/D07/veto-principle')):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', "  elif corroboration!=1:limit('The veto", "  elif corroboration==-1:limit('The veto", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', "  elif ans(673)!='bind' or court!=1 or", "  elif ans(673) not in (None,'bind') or court==-1 or", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', '  if not (yes(548) and (private or public)):', "  if no(548) or (no(552) and (no(643) or ans(640) not in (None,'accessible'))):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', '  if not (detention or search):limit(', "  against=[any(no(n) for n in (584,586,587)),any(ans(n) not in (None,'preventive','prohibited','suspicion') for n in (588,591))]\n  if all(against):limit(", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', "if not yes(697) or ans(701)=='broad':", "if no(697) or ans(701)=='broad':", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('draft08.py', "  if v('health')!='both' or v('school')!='both':", "  if v('health') not in (None,'both') or v('school') not in (None,'both'):", 'check review', 'A question left blank never costs a match. Only an answer against the view does.'),
    ('engine.py', "  delegation={'bind':1,'vital':1,'refuse':-1}.get(ans(673))", "  delegation={'bind':1,'refuse':-1}.get(ans(673))",
     'audit S8', 'The same answer counts for National sovereignty only. This is the line that decides; the earlier edit left it reading both ways.'),
    ('score89.py', "and v(89)=='extensive' and d(133) and v(648)=='reform':", "and v(89)=='extensive' and v(648)=='reform':", 'flip test', 'Opposing industry-wide bargaining goes against the view, so it cannot be what raises it.'),
    ('boundaries.py', "a.old.get(election) in (None,'other','skip','unsure') and a.old.get(rival)=='yes'):", "a.old.get(election) in (None,'other','skip','unsure') and a.old.get(rival) in (None,'yes','nonparty')):", 'flip test', 'The belief on open competition accepts elections without parties, and this line did not.'),
    ('systems.py', "if markets and framework and no(36):", "if markets and framework:", 'check review', 'ORDO-3. Rejecting liability goes against the view, so it cannot be what raises it.'),
    ('systems.py', "You reject unlimited owner liability.'+", "Full liability for owners is not confirmed.'+", 'check review', 'ORDO-3.'),
    ('release.py', "isof(7,'123') and isof(62,'4') and isof(228,'12') and democracy:", "isof(7,'123') and isof(228,'12') and democracy:", 'check review', 'LC-4. Giving markets only a share goes against the view, so it cannot be what raises it.'),
]
