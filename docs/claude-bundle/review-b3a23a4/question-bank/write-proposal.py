import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open('package.py').read().replace("__name__=='__main__'","False"))
o=[];w=o.append
def tab(h,rows):
    w('| '+' | '.join(h)+' |');w('|'+'---|'*len(h))
    for r in rows: w('| '+' | '.join(str(c).replace('|','/').replace('\n',' ') for c in r)+' |')
    w('')
def bl(*x):
    for t in x: w('- '+t)
    w('')
T={t['path']:t for t in TB};L=T['left-social-democrat']
af=[e['after'] for e in EV.values()];be=[e['before'] for e in EV.values()]
def mm(l,k):
    a,b=min(x[k] for x in l),max(x[k] for x in l);return f'{a:g}' if a==b else f'{a:g} to {b:g}'
def scr(x):
    if x['lead']: w(f'> {x["lead"]}');w('>')
    w(f'> **{x["stem"]}**');w('>')
    for t in x['options']: w(f'> ○ {t}  ')
    w('')
txt=lambda s:Q2[s]['stem'].replace('**','')
opts=lambda s:'' if list(Q2[s]['options'])==['sd','d','n','a','sa'] else ' ('+' / '.join(Q2[s]['options'].values())+')'
w('# Polyaxis question bank: recommended fixes, second version');w('')
w('For the engineer who owns routing, scoring and versions. Based on commit `b3a23a4`. It replaces the version written for `7e424dd`. Nothing here has been committed or deployed.');w('')
w('## 1. Summary');w('')
w(f'The 338 rewrites made the survey read better. They did not change its shape. The same questions still come in the same order, and the late block is still there. This package fixes the order, puts look-alikes on one screen, repairs 28 of the rewrites and adds the questions the owner approved. **It cuts nothing.** A typical left-leaning path goes from {L["today"]} screens to about {L["plus"]}.');w('')
w('**Owner decisions built in**');w('')
bl('Each person gets their own order. There is no single order for everyone.',
'No question is cut until the scoring review reports. Before one goes, we look for a better use for its screen.',
'A question nothing reads is a sign that scoring is missing something.',
'Duty to obey is three questions: in principle, toward one\'s own government, and toward a government that abuses rights.',
'Say exactly what a question is about, even if that makes it longer.',
'A full copy of answers may be kept in the browser, with a notice and a delete button.',
'The first eight new questions are approved.')
w('## 2. What to change');w('')
tab(['Tier','What','Slots','Needs','Who'],[
('0','Notices, draft safety, browser copy, late add-ons','8','Nothing from scoring','Claude: page. ChatGPT: drafts, routing'),
('1',f'{len(J["modules"])} modules, {len(J["orders"]["list"])} checked orders','all 547 roots','Ships with Tier 2','ChatGPT, from `root-order.json`'),
('2',f'{len(CD)} pair cards, {len(GR)} grids',str(len({s for c in CD for s in (c["principle"],c["first"],c["second"]) if s}|{s for g in GR for s in g["slots"]})),'Agreement on the measurement note','Claude'),
('3','Wording',str(sum(3 in e['tier'] for e in rew()['slots'])),'A yes on the checked items; a new edition','Claude'),
('4','Gates, 19 candidates to repurpose, 21 questions to connect','42','Scoring review','ChatGPT'),
('5','8 approved questions, 2 on duty, 2 behind the gate','new','Rules, readings, edition','Claude writes, ChatGPT scores')])
w('"Slot" means a question\'s permanent ID. "Root" means a question everyone is asked.');w('')
w('### Tier 0. Notices and safety');w('')
bl('**Say when an edit opens questions behind the person,** and offer the way back.',
'**Do not treat a missing draft as a new one.** `readDraft` in `Survey.tsx` still turns a 404 into an empty draft. Show "We can\'t find your saved answers" with a retry, and confirm before starting over.',
'**Keep a full copy of answers in the browser.** Notice: "We keep a copy of your answers in this browser so you don\'t lose them. Anyone who uses this browser could see them." Button: "Delete the copy on this device". Delete it on sign-out too.',
'**Ask the eight late add-ons where they belong.** `bank.ts` lines 107 to 109 still add them after everything else. `root-order.json` gives each a place.',
'**Name the edition in comparisons.** Results from the two editions are compared today with no mark.')
w('### Tier 1. An order for each person');w('')
w('**How it works.** The bank is split into small modules. Each holds everything that refers to, follows from or resembles another question in it, and opens with a one-line lead. The modules are mixed differently for each person, under fixed rules.');w('')
w('**Rules every order must pass**');w('')
bl('Every module appears once, whole.','A module that depends on another comes later (the list is in `prerequisites`).','No subject returns until at least four other modules have passed.','No more than nine screens in a row on one subject, or eight with one kind of answer, on any of the ten test paths.','On all ten paths, exactly the same questions are asked as today.')
w('**A set of 128 checked orders, or a generator run for each person?** I recommend the set. The generator that made it is `build-order.py`.');w('')
tab(['','128 checked orders (recommended)','Generate one per person'],[
('Proof','Every order was checked before release','Only a sample can be. Each new one must be checked as it is made'),
('Store','A number from 0 to 127','The seed, and the generator\'s version forever'),
('Variety','A given module can appear almost anywhere','Unlimited, for little gain'),
('If the bank changes','New file, new layout number','Old seeds give different orders unless old code is kept'),
('Measuring order effects','Many people per order','No two people alike')])
w('**What to store**');w('')
tab(['Field','Set','Note'],[
('`layout`','When the draft is created','`2` for modules. Drafts already started stay on `1`, today\'s order and page'),
('`orderId`','When the draft is created','0 to 127, picked at random by the server. Never by the page'),
('`pairFirst`','When the draft is created',f'One bit for each of the {len(CD)} cards: which half comes first'),
('`edition`','When the draft is created','As now')])
bl('**Resume:** read all four from the draft. Never pick again.',
'**Two tabs or two devices:** the first write wins. The second request gets the stored values back and uses them.',
'**Saving to an account:** the values move with the answers. If the account already has a draft, keep that draft\'s own values.',
'**Update your survey:** the new draft gets a new `orderId`. The old result keeps its own.',
'**Result:** copy all four into it, so order effects can be measured.',
'**Lost values:** if a layout 2 draft has no `orderId`, stop and report it. Do not guess.')
w('**How the checker proves it.** `check-order.ts` loads the real bank and its real `route()`. It first shows that its own router gives the same result on ten full answer sets. Then it runs all 128 orders against the first three rules and against all ten sets. The run limits are enforced when `build-order.py` picks the orders. All checks pass. Ten paths cannot cover every combination of answers, so the page should also refuse to finish while any required question is open.');w('')
tab(['Ten paths','Today','Example order (number 0)'],[
('Longest run on one subject',mm(be,'longestTopicRun')+' questions',mm(af,'longestTopicRun')+' screens'),
('Typical run',mm(be,'medianRun'),mm(af,'medianRun')),('Subject changes',mm(be,'topicSwitches'),mm(af,'topicSwitches')),
('Returns to a topic with no lead',mm(be,'returnsUnannounced'),'0'),('Longest run of one answer type',mm(be,'longestKindRun'),mm(af,'longestKindRun'))])
w('**Order effects are a cost.** Two people may see a question early or late. Across many people that evens out. For two friends it does not. The methodology page should say so.');w('')
w('**Parts.** Mark seven parts at module boundaries: "Part 3 of 7. A good place to pause." Keep "about 90 minutes" and never give a question count. In the progress map, fill each column from the bottom and remove the moving marker. It would jump around in a mixed order.');w('')
w('### Tier 2. Cards and grids');w('')
w('**Pair card.** The rule first, if there is one. Then a scenario. Then "You said {answer}. Now…" with a one-tap "Same answer" and the full scale. Lines are in Appendix A. The measurement question is in `pair-cards-measurement-note.md` and needs agreement first.');w('')
w('**The halves must match again.** The switch line says "Everything else is the same". In the new edition that is no longer true for most pairs. `scenarios.with-cards.proposed.json` brings back the earlier matched wording for pairs and grid rows. Release it **with** the cards, not before. On its own it would bring the repetition back.');w('')
w('**Grid.** One question, one row per item, "Same for all", and any row can be changed. Stack the rows on a phone. Text is in Appendix B.');w('')
w('Keep N1 to N6. Each is the only source of a result band.');w('')
w('### Tier 3. Wording');w('')
w('Two files follow the `scenarios.json` format. Both pass the repository\'s own tests in a scratch copy (22 of 22: patch, copy, layout, storage and profile tests).');w('')
def cnt(n):
    c=json.load(open(f'carry-from-cases-1.{n}.json'));return len(json.load(open(f'scenarios.{n}.proposed.json'))),len(json.load(open(f'wording-only.{n}.proposed.json'))),len(c['carry']),len(c['askAgain'])
a1,a2=cnt('now'),cnt('with-cards')
tab(['File','Entries','Carried from 08.9','Changed since cases-1','of which carry / ask again','When'],[
('`scenarios.now.proposed.json`',a1[0],a1[1],a1[2]+a1[3],f'{a1[2]} / {a1[3]}','First. Needs no new page'),
('`scenarios.with-cards.proposed.json`',a2[0],a2[1],a2[2]+a2[3],f'{a2[2]} / {a2[3]}','Together with cards and grids')])
w('**These are a new edition.** Your own rule says never to edit cases-1 in place. `storage.ts` accepts only `cases-1`, so it must learn the new name first. `carry-from-cases-1.*.json` lists which cases-1 answers still hold. Do **not** use `survey-copy.proposed.json` from my first package. It would change the old edition under finished results.');w('')
nacc=len(V.ACCEPT) if 'V' in globals() else len(BS.V.ACCEPT)
w(f'**What is in them.** Of my 50 earlier rewrites I dropped {nacc}, because your versions are as good. {len(BS.mine)} cover questions you left alone. 28 entries repair revisions that failed (reasons in Appendix C). {len(BS.EXPL)} more make vague subjects explicit. Two help lines tell people who like things as they are how to answer.');w('')
chk=[s for s in BS.now if BS.text(s,BS.now)!=BS.text(s,BS.S) and s not in BS.same1 and s not in BS.restore and s in set(BS.mine)|set(BS.EXPL)]
w('**Rule for every question from now on:** name the thing, the actor and the place. Longer is fine. More complicated is not.');w('')
w('**These need a yes from the scoring side,** because the claim may move slightly: '+', '.join(f'`{s}`' for s in chk)+'. Also all 28 repairs: old answers to them should be asked again, except where the carry file says otherwise.');w('')
w('### Tier 4. Nothing is cut yet');w('')
w('**A. Nineteen candidates.** They look like leftovers. Each is matched to a better use for its screen. None has a strong enough case to be dropped with nothing in its place.');w('')
w('**Scoring evidence, the same for all 19: pending.** The scoring review has not reported. Its data so far (ten answer sets) shows no effect on any grade, band, prompt or comparison. My own runs of the real scorer on 20 answer sets agree: removing all 19 changed nothing, and neither did 1,429 trials of other answers. Both used the wording at `7e424dd`; the scorer and the codes have not changed since.');w('')
WHY={'EC-25/D07c/equal-terms':'Nothing word for word. It is a shopping choice, next to questions about policy','BE-01/D07g/ethnicity':'Nothing word for word. It assumes the person has both communities'}
tab(['Candidate, as shown now','What it repeats','Better use for the screen','Status'],[(f'`{s}`: "{txt(s)}"{opts(s)}',(WHY[s] if s in WHY else ' '.join(f'`{d}`: "{txt(d)}"{opts(d)}' for d in DUPOF[s])),f'`{REP[s][0]}`. {REP[s][1]}','approved' if REP[s][0] in OK else 'asked for, wording new' if 'duty' in REP[s][0] else 'draft') for s in CAND])
w('Two cautions. The eight "Duty" candidates are seen only by people who agreed that the action is allowed, and several would share one grid, so replacing them adds more than it frees. And the fuller text of each new question is in Appendix D.');w('')
w('**B. Twenty-one substantive questions feed nothing.** This is a finding for the scoring owner, not a list of cuts. They were not forgotten: `slot-map.json` marks nearly all of them "named" or "revise" and says to keep the choice without drawing a general conclusion. That caution is right. But T3, T4 and T6 show a middle way. Review prompts compare them with a stated principle. Nobody did that for the other eleven. `T12` is the first question everyone sees.');w('')
tab(['Slot','What it measures','Read it with','Helps describe','Proposed use'],[(f'`{s}`',a,f'`{b}`',c,d) for s,(a,b,c,d) in RD.items()])
w('Let none of these move a grade at first. Start with prompts and named bands, then decide from real answers. Until then the survey should not imply that they affect the result.');w('')
w('**C. Gate two.** `EC-16/D07g/transition` and `/endpoint` still assume the person wants to leave capitalism. Ask them only after "Replace the system" in `PH-04/Common/1` or `/2`, in the wording in Appendix D. They feed bands EC-16~8 and EC-16~9 and one Marxism rule. In ten test sets the gate changed no grade, but it changed other output in seven. Those bands must be allowed to read "not asked".');w('')
w('### Duty to obey: one module, separate questions');w('')
w('Lead: "'+next(m['lead'] for m in J['modules'] if m['id']=='sta-duty')+'". Plain choices, not a ladder.');w('')
w('**1. In principle** (`S1.b/Common/1`, same codes, agree scale). Proposed wording:');w('')
w('> **Suppose a law was passed in the proper way. That alone gives me a moral duty to obey it, even if I think the law is pointless.**');w('')
w('Same claim as now, in plainer words. It feeds Philosophical anarchism, so confirm it before use. It is not in the proposed files.');w('')
w('**2. Your own government** (new)');w('');scr(DUTY[0])
w('**3. A government that abuses rights** (new)');w('');scr(DUTY[1])
w('**4. Does any government have this right?** (`S1.b/P87/duty`, same codes). Keep it only while scoring needs it:');w('')
q=dict(BS.a['S1.b/P87/duty']);q.update(BS.now['S1.b/P87/duty']);scr(dict(lead='',stem=q['stem'],options=list(q['options'].values())))
tab(['Decision for scoring','My suggestion'],[
('Can question 2 answer question 4?','Partly. Either "Yes" means at least one government has the right, which is code `yes`. Then question 4 can be skipped. "No. No government could" is close to `none`. "This government has not earned it" has no old code, so ask question 4'),
('`S1.b/Clarify/1`, the yearly address rule','It is the case behind question 1 and is used as detail for band S1.b~1. Keep it until the scoring review reports. Then its screen can pay for question 2 or 3'),
('What ends the duty?','`S1.a/Clarify/1` already lists the conditions for people who say government must earn the right. Do not ask twice'),
('The ladder display','Remove `S1.b/P87/duty` from `displaySteps` in `genome-map.ts`. One count in `survey-layout.test.mjs` changes')])
w('### Tier 5. Approved new questions');w('')
w('The owner has approved these eight. I evened out the answers in `NEW/flood-town`, because only one of them named its downside. The scenarios are unchanged.');w('')
tab(['New question','What it measures','Takes the screen of'],[(f'`{x["id"]}`',x['construct'],f'`{x["replaces"]}` (when released)' if '/' in x['replaces'] else x['replaces']) for x in FIRST])
w('Each needs a rule, a reading and a label **before it is asked**. Otherwise we add eight more questions that feed nothing.');w('')
w('### Screens per path');w('')
tab(['Path','Today','Cards and grids','Plus gate, 8 approved and 2 on duty','If all 19 are also swapped'],[(t['path'],t['today'],t['grouped'],t['plus'],t['swapped']) for t in TB])
w('A card or grid counts as one screen. Nothing is removed in the second and third columns. Cards and grids free about 100 screens, and the new questions use ten of them.');w('')
w('## 3. What ships together');w('')
tab(['Release','Contents','New edition?'],[
('1. Repairs','Tier 0. `scenarios.now`','Yes, text only'),
('2. New layout','Tiers 1 and 2 with `scenarios.with-cards`, leads, parts, map, stored order','Yes, text and layout'),
('3. New questions','The gate, the eight, the two on duty, their rules and readings','Yes, and scoring'),
('4. Reuse','Readings for the 21. Swaps for the 19, one by one, after the scoring review','Yes, and scoring')])
bl('**Order never ships without cards and grids.** Look-alikes would sit next to each other unexplained.','**Drafts in progress finish on the old layout.**','**Skip Release 1 if Release 2 is close.** Otherwise people who update twice are asked some questions twice.')
w('## 4. Risks');w('')
bl('Side-by-side pairs measure a considered view, not an unnoticed double standard. See the measurement note.','Grids invite one answer for every row. Record when "Same for all" is used.','Order and wording can both move answers. Compare results across layouts and editions with care.','In 60 tests, shuffling the order of stored answers never changed the scorer\'s output. That says nothing about how people answer.')
w('## 5. Who owns what');w('')
tab(['Claude','ChatGPT'],[('Wording, leads, cards, grids, notices, mobile results fix','Routing, gates, scoring, versions, stored order and pair bits, methodology')])
w('## 6. Still to decide');w('')
tab(['#','Who','Question','Recommended'],[
(1,'Owner','Are the two new duty questions right?','Yes'),(2,'Owner','Are the drafts in Tier 4 worth writing rules for?','Decide after the scoring review'),
(3,'ChatGPT','Is the pair card a considered view, as in the note?','Yes'),(4,'ChatGPT','128 checked orders, or a generator?','128'),(5,'ChatGPT','Is the duty mapping acceptable?','Yes, with question 4 kept for now')])
w('## 7. Not verified');w('')
bl('No wording, card, grid or order has been tried on people.','The scoring review has not reported. I used its data files.','Cards and grids are not built, so the phone layout is a judgment.','The proposed readings are suggestions. None has been run through the scorer.','I alone checked the new questions for neutral wording.')
w('## Files');w('')
tab(['File','What it is'],[('`rewrites.json`','One entry per affected slot, with current and proposed text, and all new questions'),('`root-order.json`','Modules, 128 orders, prerequisites, places for the late eight'),('`check-order.ts`','The checker'),('`scenarios.*.proposed.json`, `wording-only.*.proposed.json`, `carry-from-cases-1.*.json`','The two wording sets'),('`pair-cards-measurement-note.md`','For agreement before building cards')])
w('---');w('');w('# Appendices');w('');w('## A. Pair cards');w('')
w('`{X}` is the first answer. The second line is for the reverse order. Rules marked * are scored in their own right.');w('')
for c in CD:
    p=c['principle'];w(f'- **{c["id"]}** ({c["kind"]}). Rule: '+(f'`{p}`'+('' if re.match(r"N\d",p) else ' *') if p else 'none')+f'. Steps: `{c["first"]}`, `{c["second"]}`\n  - {c["afterFirst"]}\n  - {c["afterSecond"]}')
w('');w('"Side" pairs change who benefits, so always randomize them.');w('');w('## B. Grids');w('')
for g in GR: w(f'- **{g["id"]}**: "{g["stem"]}"\n  - Rows: '+'; '.join(f'{r} (`{s}`)' for s,r in zip(g['slots'],g['rows']))+f'\n  - Answers: {g["answers"]}'+(f'\n  - {g["note"]}' if g['note'] else ''))
w('');w('## C. Wording changes since cases-1');w('');w('### Repairs to the 338');w('')
for s,pb,f,why in BS.V.NOW:
    q=dict(BS.a[s]);q.update(BS.now.get(s,{}));ch=[k for k in('stem','help','options') if (q.get(k) or '')!=(Q2[s].get(k) or '')]
    w(f'- `{s}` ({pb})')
    for k in ch:
        v=lambda x:' / '.join(x[k].values()) if k=='options' else (x.get(k) or 'none').replace('**','');w(f'  - {dict(stem="Question",help="Help",options="Answers")[k]} now: {v(Q2[s])}');w(f'  - {dict(stem="Question",help="Help",options="Answers")[k]} proposed: {v(q)}')
    w(f'  - Why: {why}')
w('');w('### Questions the 338 left alone, and vague subjects');w('')
wl={**{s:(v[0],v[2],v[3]) for s,v in BS.mine.items()},**BS.EXPL}
for s,(t,sure,note) in wl.items():
    op=BS.mine[s][1] if s in BS.mine else None
    w(f'- `{s}`'+('' if sure=='same' else ' **(check first)**')+f'\n  - Now: {txt(s)}\n  - Proposed: {t.replace("**","")}'+('\n  - Answers: '+' / '.join(op.values()) if op else '')+f'\n  - {note}')
w('');w('Help lines:');w('')
for s,(f,t,note) in BS.wm.HELP.items():
    if s!='S1.e/Common/3': w(f'- `{s}`: {t}')
w('');w('## D. New questions, as they would appear');w('')
def show(l):
    for x in l:
        w(f'**`{x["id"]}`**'+(f'. Measures: {x["construct"]}.' if x.get('construct') else ''));w('');scr(x)
w('### Approved');w('');show(FIRST);w('### With the gate');w('');show(TRANS);w('### Drafts, not yet seen by the owner');w('')
for x in SECOND:
    if x['id'] in {v[0] for v in REP.values()}: x['construct']=next(v[1] for v in REP.values() if v[0]==x['id'])
show(SECOND)
w('## E. Module leads');w('')
for m in J['modules']: w(f'- {m["lead"]}')
t='\n'.join(o)+'\n';open('Polyaxis-Question-Bank-Fix-Proposal.md','w').write(t);print('main words',len(t.split('# Appendices')[0].split()),'total',len(t.split()),'check',chk)
