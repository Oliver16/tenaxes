import json,collections,statistics as st
from importlib.machinery import SourceFileLoader as L
BS=L('bs','build-scenarios.py').load_module();V=BS.V;a,b=BS.a,BS.b;cl=BS.d.cl
ns={};exec(open('groups.py').read(),ns);exec(open('status.py').read(),ns);G,ST=ns['G'],ns['ST']
import glob,os
PP={os.path.basename(f)[:-14]:[r['slot'] for r in json.load(open(f))] for f in sorted(glob.glob('paths/*.rendered.json'))}
EC=json.load(open('echoes.json'))
def pos(s):
    v=[A.index(s)+1 for A in PP.values() if s in A];l=PP['left-social-democrat']
    return (str(l.index(s)+1) if s in l else '-')+f' ({min(v)}-{max(v)})'
t=lambda s:b[s]['stem'].replace('**','')
o=[];w=o.append
def tab(h,rows):
    w('| '+' | '.join(h)+' |');w('|'+'---|'*len(h))
    for r in rows: w('| '+' | '.join(str(c).replace('|','/').replace('\n',' ') for c in r)+' |')
    w('')
def bl(*x):
    for i in x: w('- '+i)
    w('')
C=collections.Counter(v[0] for v in ST.values());NP=sum(v[2] for v in ST.values())
new=[x for x in V.NOW];nA=sum(cl[x[0]]=='A' for x in new)
ec=lambda k:(min(r[k] for r in EC.values()),max(r[k] for r in EC.values()))
w('# Second review of the question bank');w('')
w('Commit `b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb`, compared with `7e424dd`. The first pass was made without reading anyone\'s notes. For this one I read them.');w('')
w('## Verdict');w('')
w('**Better to read, still built the same way.** The 338 rewrites removed most of the near-identical wording. The order has not changed, so the survey still returns to old subjects for its last quarter, with no explanation. Some rewrites also broke things: 28 need repair, and most mirror pairs no longer mirror each other.');w('')
w('**I would not promote this version widely yet.** It is fine for invited testers who know it is a test. Before a wider launch, fix the five things under "Must fix".');w('')
w('## What changed');w('')
bl('338 of 701 questions read differently. 331 have new question text, 50 new help text, 23 a changed lead, 5 new answer labels. Every change is in `diff-7e424dd-b3a23a4.md`.',
'No slot, answer code, condition or follow-up changed. `bank.ts`, `bank.generated.json` and the band definitions are the same files. **So no slot feeds a different band or rule than before.**',
'The old edition keeps its old text for drafts and results made under it. New drafts use the new edition, `cases-1`.',
'"Update your survey" carries 62 of the 338 and asks the other 276 again. On my ten paths that means 213 to 275 questions asked again. Of the 276, 94 can move a grade and 81 drive a result band.',
'**It takes longer to read.** Each path has 9 to 11% more words. The left-leaning path goes from 15,575 to 17,192. Nobody has checked this against "about 90 minutes".')
w('## The order claim holds');w('')
w('ChatGPT said the order is unchanged. I checked, and it is. The same ten answer sets give the same questions in the same positions. All 701 slots are reached. The late block still runs from question 462 to 614 on the left-leaning path.');w('')
tab(['Ten paths','At 7e424dd','At b3a23a4'],[
('Returns to an earlier topic, no lead','172 to 183','172 to 183'),
('Questions 480 to 520 on a topic last seen 20+ questions ago','%d to %d of 41'%ec('topicReturns'),'the same'),
('Questions 480 to 520 that echo a question in my list','%d to %d'%ec('echoes'),'%d to %d'%ec('echoesNotFixed')),
('Questions with a similarly worded one 20+ earlier, whole path','%d to %d'%ec('similarWordingOld'),'%d to %d'%ec('similarWordingNew')),
('The same, in 480 to 520 only','%d to %d'%ec('windowOld'),'%d to %d'%ec('windowNew')),
('Look-alike pairs in the whole bank (automatic sweep)','264','160, of which 15 are new and weak')])
w('So a tester would now feel less "I have seen this exact sentence" and just as much "why are we back here?". That is a real gain and not a fix.');w('')
w('Reading level is about the same: median grade 9.7 (was 9.8). Twelve questions are at grade 16 or above (was 16). The hardest is now `BE-09/Common/2/Preference`, a rewrite.');w('')
w('## Score card');w('')
tab(['Status of my findings','Count','Meaning'],[
('Fixed',C['F'],'No action left'),('Improved',C['I'],'Reads better. The overlap, distance or premise remains'),('Unchanged',C['U'],'Same problem as before'),('Worse',C['W'],'The rewrite harmed it'),
('Not a fault',len(G)-len(ST),'Groups I had judged distinct. No action before, none now')])
w(f'That covers all {len(G)} groups. In {NP} of them the rewrite also brought in a new problem.');w('')
w('## Must fix before promoting widely');w('')
w('**1. The order, together with cards and grids.** The late block is the main reason people think the survey looped. One order per person, in short labeled modules, is specified in the proposal.');w('')
w('**2. Rewrites that bias or change a question that affects grades.** '+f'Of the 28 repairs, {nA} are on questions that can move a profile grade. The worst three:');w('')
for s in('PH-02/Common/1','EN-09/Common/2','PH-04/Common/2'):
    x=next(y for y in V.NOW if y[0]==s);w(f'- `{s}`, question {pos(s)}. "{t(s)}" {x[3]} Fix: bring back "{a[s]["stem"]}"')
w('')
w('All three are in `scenarios.now.proposed.json`.');w('')
w('**3. The two tax questions about leaving capitalism.** `EC-16/D07g/transition` '+f'({pos("EC-16/D07g/transition")}) and `/endpoint` ({pos("EC-16/D07g/endpoint")}). Everyone still gets them, and there is still no way to say "I don\'t want that". Gate them on "Replace the system".');w('')
w('**4. The duty to obey.** '+f'`S1.b/P87/duty` ({pos("S1.b/P87/duty")}): "{t("S1.b/P87/duty")}" It asks yes or no, then offers answers that are neither. Use the new module in the proposal, which asks about the principle, the reader\'s own government and an abusive one.');w('')
w('**5. A missing draft still opens as an empty survey.** A 404 on load becomes question 1. Someone at question 500 could start again and not know why. I read this in the code and did not reproduce it.');w('')
w('## Can wait');w('')
bl('The other repairs, which are in the same file, so they can ship together with item 2.','Connecting the 21 questions that feed nothing. Until then, do not suggest that every answer shapes the result.','The 19 possible swaps, after the scoring review.','The eight approved questions. They need rules first, or they will feed nothing too.','Marking the edition in friend comparisons.')
w('## Your flagged questions');w('')
F=[('Taxes in a move away from capitalism','EC-16/D07g/transition','Not fixed. Still assumes you want it'),
('Who should own a worker-run factory','EC-02/D08b/title','Not touched. New wording ready'),
('Limits on the governing party','S5b.a/D07g/party','Better. Still says only "institutions outside that party". New wording names a court'),
('Two goods, same price','EC-25/D07c/equal-terms','Now two lamps. Still a shopping question. Possible swap'),
('The "today" ownership questions','EC-01/D07c/today-investor','Better. Each has its own case. One grid later'),
('The highway protests','P10b','Less repetitive, but the wording now leans toward the protesters'),
('The web designer pair','P3a','Less repetitive, but the two halves no longer match'),
('Which emergency rule','S5b.e/Cases/1','Better. The halves differ in more than one way'),
('Compensation for racial exclusion','C4b.a/Cases/1','Worse. A fund already exists, yet "no compensation" is an answer'),
('The harsher sentence','SO-08/D08/authority','Not touched. New wording ready'),
('"An expansion" of what','EN-09/D08/habitat','Nearly fixed. Resorts on an island, but the last line still says "the expansion"'),
('Experts deciding goals, five in a row','G4a.a/Common/1/budget','Better cases. Still at the very end for some people. One grid'),
('Duty to obey any government','S1.b/P87/duty','Worse. New module ready')]
tab(['Question','Slot','Position','Now'],[(x,f'`{s}`',pos(s),y) for x,s,y in F])
w('Position is for the left-leaning path, with the range over all ten.');w('')
w('## Problems the rewrites introduced');w('')
w('### 1. Mirror pairs no longer mirror');w('')
w('A pair works by changing one fact. In the new edition P1, P3, P4, P5, P7, P9 and P10 change several, and so do most paired cases, such as `SO-04`, `S4.a`, `EN-11`, `PH-03`, `BE-03` and `O5.a`. `P5` is the clearest:');w('')
bl(f'`P5a`: "{t("P5a")}"',f'`P5b`: "{t("P5b")}"')
w('A difference between the two could come from the topic, the format or anything else. The result page admits this: "These situations differ in more than one way." It still uses these pairs to ask people about a possible mismatch. `P2a` and `P5a` are also carried over while their partners are asked again, so a result can hold halves from two editions.');w('')
w('Keep the varied text for now, because the pairs are far apart. Bring the matched text back on the day cards ship.');w('')
w('### 2. A scene, then a rule about something wider');w('')
SR='EC-06/07/rent EC-10/Common/1/Detail EC-10/Clarify/1/Detail EN-05/D07g/places PH-02/Clarify/1 PH-02/D07/values-conflict PH-08/Common/2 CU-01/Clarify/1 SO-12/Common/2 G1.c/D07e/hierarchy G5.a/D07e/assembly G5.c/Common/1 S1.a/D07k/limits S1.e/Common/3 S1.e/D07b/freedom-default S1.e/D07g/private-dependence S3.a/Common/2 S3.a/Common/3 S3.c/Common/2 S4.b/Common/1/Detail S5b.f/Common/2 S5b.f/D07k/challenge S6.a/Common/1 S6.a/Common/3 S6.b/Common/1 S6.b/Explore/1 S6.b/Repair/lawful W1.a/D07j/consent'.split()
assert all(s in BS.S for s in SR)
w(f'About {len(SR)} rewrites set out one case and then ask about a general rule. Example, `G1.c/D07e/hierarchy`: "{t("G1.c/D07e/hierarchy")}" Is the answer about the director or about everyone in authority? Someone may agree with one and not the other. For new text, use "for example" inside the rule, or ask about the case alone.');w('')
w('<details><summary>The slots</summary>');w('');w(', '.join(f'`{s}`' for s in SR));w('');w('</details>');w('')
w('### 3. All 28 repairs');w('')
w('Ranked by how much the question matters to results, then by harm. A moves a grade, B drives a band, C is detail, D has no effect found.');w('')
rk={'A':0,'B':1,'C':2,'D':3,'E':4}
def fix(x):
    s=x[0]
    if x[2]=='restore': return f'Bring back: "{a[s]["stem"]}"'.replace('**','')
    q=BS.now[s];return ' '.join(f'{k.capitalize() if k!="stem" else ""}{": " if k!="stem" else ""}"{q[k]}"' if k!='options' else 'Answers: '+' / '.join(q[k].values()) for k in x[2]).replace('**','')
tab(['Slot','Class','Position','Rendered now','Problem','Fix'],[(f'`{x[0]}`',cl[x[0]],pos(x[0]),t(x[0]),f'{x[1].capitalize()}. {x[3]}',fix(x)) for x in sorted(V.NOW,key=lambda x:rk[cl[x[0]]])])
w('### 4. Carried or asked again');w('')
w('I agree with nearly all 62 carried questions. I would look again at three: `PH-04/Common/2`, where the question and its answers no longer fit together, `EC-02/Common/1`, which lost its definition of "major decision", and `W1.a/D07/veto-principle`, which got harder to read.');w('')
w('## Agreements and disagreements with ChatGPT\'s notes');w('')
w('From `docs/claude-scenario-review.md`, `docs/d8-question-patches.md` and the note relayed to me.');w('')
bl('**Agree: the main failure is the order.** Confirmed above.',
'**Agree: never guess a single choice from a checklist, never edit a released edition, ask again when in doubt.** My files follow this.',
'**Agree: pilot both editions before claiming they are equal.** It matters more now, since the new edition is longer.',
'**Disagree: that the rewrites keep the same measurement.** The notes ask reviewers to flag cases that "break a matched comparison by varying two facts at once". By that test most pairs fail.',
'**Disagree: one shared pool of results.** The scoring version is still 08.9 for both editions, and I found no edition check in invites or comparisons. At the least, name the edition.',
'**Partly agree: varied scenes reduce repetition.** They do for the eye. They also add reading, and the survey still asks the same decision again.',
'**The older audits** (`question-bank-audit.md`, `question-content-audit.md`) describe earlier, smaller banks. They do not apply to this one.')
w('## Scoring evidence');w('')
w('The scoring review had not published its report or its pair table when I finished. I used its slot data. The classes A to E come from there and were measured at `7e424dd`. Since codes, routing and band sources are the same, they should still hold. Everything that depends on its conclusions is marked pending in the proposal.');w('')
w('**21 substantive questions feed nothing:** 11 of the 14 trade-offs and ten others. `T12`, the first question everyone sees, is one. The proposal gives each a suggested reading.');w('')
w('## Checks run on the package');w('')
bl('`scenarios.now` and `scenarios.with-cards`: 22 of 22 repository tests pass with each (patch, copy, layout, storage, profile presentation), in a scratch copy. The untouched commit also passes 22 of 22. I did not run the full suite or a build.','`root-order.json`: 128 orders, all checks pass on all ten paths.')
w('## Not verified');w('')
bl('Nothing was tried on people, on a phone or on the live site.','My answer sets are invented.','Status calls are my own reading of each group. Another reviewer may differ on some.','I read the saving and comparison code but did not run it in this pass.')
w('## Status of every finding');w('')
nm={'F':'Fixed','I':'Improved','U':'Unchanged','W':'Worse'}
def grp(x): return ', '.join(f'`{s}`' for s in x[1])
tab(['Finding','Status','New problem?','What remains','Slots'],[(x[5] if isinstance(x[5],str) else x[0],nm[ST[x[0]][0]],'yes' if ST[x[0]][2] else '',ST[x[0]][1],grp(x)) for k in 'WUIF' for x in G if x[0] in ST and ST[x[0]][0]==k])
w('**Judged distinct, no action:** '+', '.join((x[5] if isinstance(x[5],str) else x[0]) for x in G if x[0] not in ST)+'. The mirror pairs in this list are covered under "Mirror pairs no longer mirror".');w('')
w('## Files');w('')
w('All in `/home/claude/qb/pass2/`: `Polyaxis-Question-Bank-Fix-Proposal.md`, `rewrites.json`, `root-order.json`, `check-order.ts`, `scenarios.*.proposed.json`, `wording-only.*.proposed.json`, `carry-from-cases-1.*.json`, `pair-cards-measurement-note.md`, `diff-7e424dd-b3a23a4.md`, `paths/` and the scripts.')
open('second-pass-report.md','w').write('\n'.join(o)+'\n');print(C,NP,nA,len(SR),len('\n'.join(o).split()))
