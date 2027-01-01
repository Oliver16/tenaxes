# Second review of the question bank

Commit `b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb`, compared with `7e424dd`. The first pass was made without reading anyone's notes. For this one I read them.

## Verdict

**Better to read, still built the same way.** The 338 rewrites removed most of the near-identical wording. The order has not changed, so the survey still returns to old subjects for its last quarter, with no explanation. Some rewrites also broke things: 28 need repair, and most mirror pairs no longer mirror each other.

**I would not promote this version widely yet.** It is fine for invited testers who know it is a test. Before a wider launch, fix the five things under "Must fix".

## What changed

- 338 of 701 questions read differently. 331 have new question text, 50 new help text, 23 a changed lead, 5 new answer labels. Every change is in `diff-7e424dd-b3a23a4.md`.
- No slot, answer code, condition or follow-up changed. `bank.ts`, `bank.generated.json` and the band definitions are the same files. **So no slot feeds a different band or rule than before.**
- The old edition keeps its old text for drafts and results made under it. New drafts use the new edition, `cases-1`.
- "Update your survey" carries 62 of the 338 and asks the other 276 again. On my ten paths that means 213 to 275 questions asked again. Of the 276, 94 can move a grade and 81 drive a result band.
- **It takes longer to read.** Each path has 9 to 11% more words. The left-leaning path goes from 15,575 to 17,192. Nobody has checked this against "about 90 minutes".

## The order claim holds

ChatGPT said the order is unchanged. I checked, and it is. The same ten answer sets give the same questions in the same positions. All 701 slots are reached. The late block still runs from question 462 to 614 on the left-leaning path.

| Ten paths | At 7e424dd | At b3a23a4 |
|---|---|---|
| Returns to an earlier topic, no lead | 172 to 183 | 172 to 183 |
| Questions 480 to 520 on a topic last seen 20+ questions ago | 31 to 40 of 41 | the same |
| Questions 480 to 520 that echo a question in my list | 18 to 28 | 17 to 28 |
| Questions with a similarly worded one 20+ earlier, whole path | 80 to 97 | 34 to 46 |
| The same, in 480 to 520 only | 7 to 16 | 4 to 7 |
| Look-alike pairs in the whole bank (automatic sweep) | 264 | 160, of which 15 are new and weak |

So a tester would now feel less "I have seen this exact sentence" and just as much "why are we back here?". That is a real gain and not a fix.

Reading level is about the same: median grade 9.7 (was 9.8). Twelve questions are at grade 16 or above (was 16). The hardest is now `BE-09/Common/2/Preference`, a rewrite.

## Score card

| Status of my findings | Count | Meaning |
|---|---|---|
| Fixed | 2 | No action left |
| Improved | 59 | Reads better. The overlap, distance or premise remains |
| Unchanged | 16 | Same problem as before |
| Worse | 10 | The rewrite harmed it |
| Not a fault | 11 | Groups I had judged distinct. No action before, none now |

That covers all 98 groups. In 30 of them the rewrite also brought in a new problem.

## Must fix before promoting widely

**1. The order, together with cards and grids.** The late block is the main reason people think the survey looped. One order per person, in short labeled modules, is specified in the proposal.

**2. Rewrites that bias or change a question that affects grades.** Of the 28 repairs, 11 are on questions that can move a profile grade. The worst three:

- `PH-02/Common/1`, question 215 (184-260). "A city is designing a public square. Its plan aims to give people room to express themselves, fair access to space and protection from physical harm. Why do freedom, fairness and security matter in decisions like this?" It asked why these values matter at all. It now asks why they matter "in decisions like this", about a public square. It changes grades in 10 of 10 test sets. Fix: bring back "Why do freedom, fairness and security matter?"
- `EN-09/Common/2`, question 173 (148-213). "Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved. Should wealthy countries still treat economic growth as a goal in itself?" "Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved" argues for one answer before asking. It changes grades in 7 of 10 test sets. Fix: bring back "Should wealthy countries treat economic growth as a goal in itself?"
- `PH-04/Common/2`, question 222 (188-269). "Once the United States has had time to carry out any changes you favor, how much should its basic rules for ownership and production differ from today?" "How much should its basic rules … differ from today?" is answered by "Limited improvements" or "Replace the system". It changes grades in 10 of 10 test sets. Fix: bring back "In the long run, what should happen to America’s economic system, including who owns businesses and how decisions about production are made?"

All three are in `scenarios.now.proposed.json`.

**3. The two tax questions about leaving capitalism.** `EC-16/D07g/transition` (558 (499-636)) and `/endpoint` (560 (501-638)). Everyone still gets them, and there is still no way to say "I don't want that". Gate them on "Replace the system".

**4. The duty to obey.** `S1.b/P87/duty` (613 (549-691)): "Thinking about governments that actually exist today, does any have a standing moral claim to obedience even when a person has no separate reason to do what its law requires?" It asks yes or no, then offers answers that are neither. Use the new module in the proposal, which asks about the principle, the reader's own government and an abusive one.

**5. A missing draft still opens as an empty survey.** A 404 on load becomes question 1. Someone at question 500 could start again and not know why. I read this in the code and did not reproduce it.

## Can wait

- The other repairs, which are in the same file, so they can ship together with item 2.
- Connecting the 21 questions that feed nothing. Until then, do not suggest that every answer shapes the result.
- The 19 possible swaps, after the scoring review.
- The eight approved questions. They need rules first, or they will feed nothing too.
- Marking the edition in friend comparisons.

## Your flagged questions

| Question | Slot | Position | Now |
|---|---|---|---|
| Taxes in a move away from capitalism | `EC-16/D07g/transition` | 558 (499-636) | Not fixed. Still assumes you want it |
| Who should own a worker-run factory | `EC-02/D08b/title` | 592 (533-670) | Not touched. New wording ready |
| Limits on the governing party | `S5b.a/D07g/party` | 561 (502-639) | Better. Still says only "institutions outside that party". New wording names a court |
| Two goods, same price | `EC-25/D07c/equal-terms` | 526 (467-604) | Now two lamps. Still a shopping question. Possible swap |
| The "today" ownership questions | `EC-01/D07c/today-investor` | 522 (463-600) | Better. Each has its own case. One grid later |
| The highway protests | `P10b` | 317 (266-387) | Less repetitive, but the wording now leans toward the protesters |
| The web designer pair | `P3a` | 551 (492-629) | Less repetitive, but the two halves no longer match |
| Which emergency rule | `S5b.e/Cases/1` | 543 (484-621) | Better. The halves differ in more than one way |
| Compensation for racial exclusion | `C4b.a/Cases/1` | 326 (274-398) | Worse. A fund already exists, yet "no compensation" is an answer |
| The harsher sentence | `SO-08/D08/authority` | 603 (544-681) | Not touched. New wording ready |
| "An expansion" of what | `EN-09/D08/habitat` | 604 (545-682) | Nearly fixed. Resorts on an island, but the last line still says "the expansion" |
| Experts deciding goals, five in a row | `G4a.a/Common/1/budget` | 607 (206-685) | Better cases. Still at the very end for some people. One grid |
| Duty to obey any government | `S1.b/P87/duty` | 613 (549-691) | Worse. New module ready |

Position is for the left-leaning path, with the range over all ten.

## Problems the rewrites introduced

### 1. Mirror pairs no longer mirror

A pair works by changing one fact. In the new edition P1, P3, P4, P5, P7, P9 and P10 change several, and so do most paired cases, such as `SO-04`, `S4.a`, `EN-11`, `PH-03`, `BE-03` and `O5.a`. `P5` is the clearest:

- `P5a`: "A public high school civics class assigns an extra reading arguing that teachers should be allowed to lead students in prayer. The class will discuss the reading. Parents who object to the reading should be able to excuse their child from the lesson."
- `P5b`: "A public high school adds a film arguing for the abolition of capital punishment to a civics lesson. Parents who object to its message should be able to have their child excused from that lesson."

A difference between the two could come from the topic, the format or anything else. The result page admits this: "These situations differ in more than one way." It still uses these pairs to ask people about a possible mismatch. `P2a` and `P5a` are also carried over while their partners are asked again, so a result can hold halves from two editions.

Keep the varied text for now, because the pairs are far apart. Bring the matched text back on the day cards ship.

### 2. A scene, then a rule about something wider

About 28 rewrites set out one case and then ask about a general rule. Example, `G1.c/D07e/hierarchy`: "A regional transit director makes decisions affecting several towns. People in authority should always be answerable to those subject to their decisions." Is the answer about the director or about everyone in authority? Someone may agree with one and not the other. For new text, use "for example" inside the rule, or ask about the case alone.

<details><summary>The slots</summary>

`EC-06/07/rent`, `EC-10/Common/1/Detail`, `EC-10/Clarify/1/Detail`, `EN-05/D07g/places`, `PH-02/Clarify/1`, `PH-02/D07/values-conflict`, `PH-08/Common/2`, `CU-01/Clarify/1`, `SO-12/Common/2`, `G1.c/D07e/hierarchy`, `G5.a/D07e/assembly`, `G5.c/Common/1`, `S1.a/D07k/limits`, `S1.e/Common/3`, `S1.e/D07b/freedom-default`, `S1.e/D07g/private-dependence`, `S3.a/Common/2`, `S3.a/Common/3`, `S3.c/Common/2`, `S4.b/Common/1/Detail`, `S5b.f/Common/2`, `S5b.f/D07k/challenge`, `S6.a/Common/1`, `S6.a/Common/3`, `S6.b/Common/1`, `S6.b/Explore/1`, `S6.b/Repair/lawful`, `W1.a/D07j/consent`

</details>

### 3. All 28 repairs

Ranked by how much the question matters to results, then by harm. A moves a grade, B drives a band, C is detail, D has no effect found.

| Slot | Class | Position | Rendered now | Problem | Fix |
|---|---|---|---|---|---|
| `EN-09/Common/2` | A | 173 (148-213) | Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved. Should wealthy countries still treat economic growth as a goal in itself? | Leading. "Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved" argues for one answer before asking. It changes grades in 7 of 10 test sets. | Bring back: "Should wealthy countries treat economic growth as a goal in itself?" |
| `PH-02/Common/1` | A | 215 (184-260) | A city is designing a public square. Its plan aims to give people room to express themselves, fair access to space and protection from physical harm. Why do freedom, fairness and security matter in decisions like this? | Changes the question. It asked why these values matter at all. It now asks why they matter "in decisions like this", about a public square. It changes grades in 10 of 10 test sets. | Bring back: "Why do freedom, fairness and security matter?" |
| `PH-04/Common/2` | A | 222 (188-269) | Once the United States has had time to carry out any changes you favor, how much should its basic rules for ownership and production differ from today? | Answers no longer fit. "How much should its basic rules … differ from today?" is answered by "Limited improvements" or "Replace the system". It changes grades in 10 of 10 test sets. | Bring back: "In the long run, what should happen to America’s economic system, including who owns businesses and how decisions about production are made?" |
| `S1.b/P87/duty` | A | 613 (549-691) | Thinking about governments that actually exist today, does any have a standing moral claim to obedience even when a person has no separate reason to do what its law requires? | Harder than before; answers no longer fit. "Governments that actually exist today" and "standing moral claim to obedience" keep both of the owner's complaints. The stem is now yes or no, but the answers are not. | "Think of all the governments in the world today. Does at least one of them have a real right to be obeyed, so that people there have a moral duty to follow its laws just because they are laws?" Answers: Yes, even for people who never agreed to be governed by it / Only for people who personally agreed to obey it / No government today has that right, though a personal promise can still bind someone / Another view |
| `PH-02/D07/values-conflict` | A | 516 (457-594) | An aid program could verify applicants’ needs more thoroughly to treat them fairly, but that would require them to disclose more personal information. Freedom, fairness and security can genuinely conflict even when each is properly understood. | Leading. It gives an example of two values conflicting, then asks whether values can conflict. The help line that explained "disagree" is gone. | Bring back: "Freedom, fairness and security can conflict even when each is properly understood." |
| `EN-03/Common/2` | A | 164 (140-204) | A forest can be valuable in its own right as a functioning ecosystem, apart from any benefits it provides to people or individual animals. | Weaker claim. "Has moral value" became "can be valuable". Almost anyone can agree with "can". | "A forest has moral value of its own as a living system, apart from any benefit to people or individual animals." |
| `EN-03/Repair/species-standing` | A | 427 (368-504) | A rare cave species provides no benefit to people or individual animals. Its continued existence can still matter morally in its own right. | Weaker claim. "Has moral value" became "can still matter morally". | "A rare cave species brings no benefit to people or individual animals. It still has moral value in its own right." |
| `BE-04/Clarify/1` | A | 350 (292-424) | A town abroad has safe streets, clean water and schools. If we can help it open a public library that residents want, we have a moral obligation to do so. | Narrower claim. Opening a library that residents want is a much smaller claim than improving living conditions. | "People in another country already have the necessities of life. We still have a moral duty to help improve their living conditions." |
| `W1.a/D07/veto-principle` | A | 518 (459-596) | Even when the United States agreed on joining an international organization to follow rules it makes, it should remain free to reject a rule the organization adopts. | Harder than before. Two ideas in one tangled sentence. | "The United States joined an international organization and agreed to follow its rules. It should still be free to reject a rule the organization makes." |
| `EC-02/Common/1` | A | 87 (77-110) | Before a large company can make a major decision, whose sign-off should it normally need? | Lost a definition. The new help line no longer says what a "major decision" is. | Help: "Major decisions include moving a factory or changing who runs the company. Choose every party whose consent should be required." |
| `EN-09/D08/habitat` | A | 604 (545-682) | Building resorts on an island would modestly raise average living standards. It would also permanently destroy the only habitat of a native lizard. No basic human need is at stake. Should the expansion go ahead? | One leftover word. The resorts are a good fix. The question still ends "Should the expansion go ahead?" | "A company wants to build resorts on an island. They would raise average living standards a little. They would also permanently destroy the only habitat of a native lizard. No one’s basic needs are at stake. Should the resorts be built?" |
| `PH-07/Common/2` | B | 229 (195-277) | When a future generation enters public school in the United States, should it inherit the same basic system for organizing public education? | Answers no longer fit. "Should it inherit the same basic system?" asks for yes or no. The answers are keep, reform, replace. | Bring back: "In the long run, what should happen to public schools as an institution in the United States?" |
| `BE-02/Repair/EqualNeed` | B | 400 (341-477) | I have enough room to store belongings for one person while their apartment is repaired. My sibling and a stranger need the space for the same length of time and have no other options. How should the family tie affect my choice? | Changes the question. "Equally urgent needs" became storage space for belongings. A hard choice is now a small favor. | Bring back: "If a sibling and a stranger have equally urgent needs and you can help only one, what should you do?" |
| `EC-20/Common/1` | B | 146 (124-182) | When businesses decide what to do with higher earnings, owners and workers may have different priorities about pay, profits or working conditions. Under the current system, how well do their interests fit together? | Leading. The new first sentence says owners and workers "may have different priorities". Whether they do is the question. | Bring back: "Under the current economic system, how well do the interests of business owners and employees fit together?" |
| `O5.d/Explore/1` | B | 398 (339-475) | A judge can include a return-to-work program in the sentence of someone already unlikely to reoffend. Helping that person rejoin the community is itself a good reason to include the program. | Weaker claim. "A goal of sentencing in its own right" became "a good reason to include the program". | Bring back: "Helping offenders rejoin the community should be a goal of sentencing in its own right." |
| `O5.d/Repair/prevention` | B | 435 (376-512) | A sentencing option is expected to reduce future crime. Preventing those crimes is itself a valid reason to consider the option. | Weaker claim. "A valid purpose" became "a valid reason to consider the option". | Bring back: "Preventing future crime is itself a valid purpose of sentencing." |
| `S5b.a/D07g/party` | B | 561 (502-639) | A governing party controls the legislature. Institutions outside that party should nevertheless have the power to enforce legal limits on the party itself. | Still abstract. "Institutions outside that party" still names no one. | "The governing party controls the legislature. A body outside the party, such as a court or an election commission, should still be able to make the party obey the law." |
| `BE-09/Common/2/Preference` | B | 21 (16-26) | Among otherwise comparable applicants for permanent residence, I would give priority to someone who already knows the American customs they would encounter in everyday life. | Hardest stem in the bank. Reading grade 18. | "Two people apply for permanent residence and are alike in other ways. I would give priority to the one who already knows American customs." |
| `EN-07.N/Explore/1` | B | 393 (334-470) | Developing manufacturing methods that produce the same goods with less environmental damage should be a priority. | Lost its point. "Should be a priority" no longer says for what. | "Developing cleaner ways to make goods should be a priority for reducing harm to the environment." |
| `P10b` | C | 317 (266-387) | Opponents of stricter climate laws deliberately close a highway for two hours by sitting across the lanes. Nobody is hurt. The blockade should lead to arrests even though the protest was peaceful. | Leading, and no longer matches p10a. "The blockade should lead to arrests even though the protest was peaceful" pleads for the protesters. P10a has no such clause. | "Opponents of stricter climate laws deliberately block a highway for two hours. Nobody is hurt. Police should arrest them for blocking the highway." |
| `P9b` | C | 357 (299-431) | A city factory shuts down. Its former employees qualify for the same federal cash benefit as unemployed workers elsewhere. Those able to work should have to show they are looking for a job to keep receiving it. | Half a mirror. P9a now says why place matters: few other employers. That is a real improvement. P9b needs the matching line, and "show they are looking" is a different demand. | "A mill closes in a large city where there are many other employers. The people it laid off qualify for a federal unemployment cash benefit. To keep receiving it, workers who can work should have to look for a job." |
| `C4b.a/Cases/1` | D | 326 (274-398) | A city barred members of one racial group from its job training program decades ago. It has now set up a compensation fund. Who should qualify? | Answers no longer fit. The city "has now set up a compensation fund", but "Offer no compensation" is still an answer. | "A city barred members of one racial group from its job training program decades ago. How should it decide who qualifies for compensation today?" |
| `C4b.a/Cases/2` | D | 599 (540-677) | A public housing authority is compensating people for past racial exclusion from city housing. What should someone have to show to qualify? | Answers no longer fit. "What should someone have to show to qualify?" cannot be answered by "Offer no compensation". | "A city barred members of one racial group from its public housing decades ago. How should it decide who qualifies for compensation today?" |
| `S1.f/Explore/1/Duty` | D | 257 (249-309) | If private schools can teach math however they choose, government is failing in its duty to set a minimum teaching standard. | Leading. "Government is failing in its duty" assumes the duty it asks about. | Bring back: "Setting a minimum standard for math instruction in private schools should be a government duty." |
| `S1.f/Explore/2/Duty` | D | 259 (251-311) | A government that lets workers with private retirement savings opt out of public pension payments is failing in its duty to require contributions. | Leading. Same. | Bring back: "The government should have a duty to require public pension contributions even from workers with private retirement savings." |
| `S1.d.labor/Common/1/Detail` | D | 240 (234-291) | Officials would be neglecting their duty if they left two days of flood relief work voluntary for physically able adults during a severe flood. | Leading and hard to read. "Officials would be neglecting their duty if they left … voluntary" assumes the duty and turns the question round. | Bring back: "During a severe flood, government should have a duty to order physically able adults to do two days of emergency relief work." |
| `EC-16/Common/2/Duty` | D | 133 (127-167) | Even when other taxes bring in enough revenue, the federal government should be required to collect an annual tax on each person’s net wealth above $10 million. | Changes the question. Adds "even when other taxes bring in enough revenue". Some people want the duty only when money is short. | Bring back: "The federal government should be required to collect an annual tax on the share of a person’s net wealth over $10 million." |
| `EC-16/Clarify/1/Duty` | D | 136 (130-170) | Even where other taxes already fund public services, government should be required to tax the rental value of land alone, excluding buildings and improvements. | Changes the question. Same added condition. | Bring back: "Government should be required to tax the rental value of land alone, excluding buildings and improvements." |

### 4. Carried or asked again

I agree with nearly all 62 carried questions. I would look again at three: `PH-04/Common/2`, where the question and its answers no longer fit together, `EC-02/Common/1`, which lost its definition of "major decision", and `W1.a/D07/veto-principle`, which got harder to read.

## Agreements and disagreements with ChatGPT's notes

From `docs/claude-scenario-review.md`, `docs/d8-question-patches.md` and the note relayed to me.

- **Agree: the main failure is the order.** Confirmed above.
- **Agree: never guess a single choice from a checklist, never edit a released edition, ask again when in doubt.** My files follow this.
- **Agree: pilot both editions before claiming they are equal.** It matters more now, since the new edition is longer.
- **Disagree: that the rewrites keep the same measurement.** The notes ask reviewers to flag cases that "break a matched comparison by varying two facts at once". By that test most pairs fail.
- **Disagree: one shared pool of results.** The scoring version is still 08.9 for both editions, and I found no edition check in invites or comparisons. At the least, name the edition.
- **Partly agree: varied scenes reduce repetition.** They do for the eye. They also add reading, and the survey still asks the same decision again.
- **The older audits** (`question-bank-audit.md`, `question-content-audit.md`) describe earlier, smaller banks. They do not apply to this one.

## Scoring evidence

The scoring review had not published its report or its pair table when I finished. I used its slot data. The classes A to E come from there and were measured at `7e424dd`. Since codes, routing and band sources are the same, they should still hold. Everything that depends on its conclusions is marked pending in the proposal.

**21 substantive questions feed nothing:** 11 of the 14 trade-offs and ten others. `T12`, the first question everyone sees, is one. The proposal gives each a suggested reading.

## Checks run on the package

- `scenarios.now` and `scenarios.with-cards`: 22 of 22 repository tests pass with each (patch, copy, layout, storage, profile presentation), in a scratch copy. The untouched commit also passes 22 of 22. I did not run the full suite or a build.
- `root-order.json`: 128 orders, all checks pass on all ten paths.

## Not verified

- Nothing was tried on people, on a phone or on the live site.
- My answer sets are invented.
- Status calls are my own reading of each group. Another reviewer may differ on some.
- I read the saving and comparison code but did not run it in this pass.

## Status of every finding

| Finding | Status | New problem? | What remains | Slots |
|---|---|---|---|---|
| School prayer essay: "allow teachers to lead" / "bar teachers from leading" | Worse | yes | One half is about prayer, the other about a film on capital punishment. The comparison is gone. | `P5a`, `P5b` |
| Sentencing goals: checklist, then the boxes as agree questions | Worse | yes | The single questions now have cases, but two make a weaker claim than "a goal in its own right". | `O5.d/Common/1`, `O5.d/Explore/1`, `O5.d/Repair/prevention`, `O5.d/Repair/accountability`, `O5.d/Repair/denunciation` |
| OWNER. Compensation for past racial exclusion: the principle, a checklist of exclusions, a training program, public housing | Worse | yes | The new stems assume a fund exists, while "Offer no compensation" is still an answer. | `C4b.a/Common/1`, `C4b.a/Common/1/Conditions`, `C4b.a/Cases/1`, `C4b.a/Cases/2` |
| Freedom, fairness and security: can they conflict? | Worse | yes | One question now narrows the topic to a public square. The other gives its answer away. | `PH-02/Common/1`, `PH-02/Clarify/1`, `PH-02/D07/values-conflict` |
| Wealth tax and land tax: allowed, required, favored | Worse | yes | The "required" versions gained a condition that the "allowed" versions lack. | `EC-16/Common/2`, `EC-16/Common/2/Duty`, `EC-16/Common/2/Preference`, `EC-16/Clarify/1`, `EC-16/Clarify/1/Duty`, `EC-16/Clarify/1/Preference` |
| Six government powers, each asked as "allowed" and then "duty" | Worse | yes | Two "duty" versions now assume the duty they ask about. | `S1.f/Common/2`, `S1.f/Common/2/Duty`, `S1.f/Common/3`, `S1.f/Common/3/Duty`, `S1.f/Common/4`, `S1.f/Common/4/Duty`, `S1.f/Clarify/2`, `S1.f/Clarify/2/Duty`, `S1.f/Explore/1`, `S1.f/Explore/1/Duty`, `S1.f/Explore/2`, `S1.f/Explore/2/Duty` |
| "In the long run, what should happen to…" schools, family, religion, community | Worse | yes | The schools question now asks for yes or no over keep, reform, replace. | `PH-07/Common/1`, `PH-07/Common/2`, `PH-07/Repair/family`, `PH-07/Repair/religion`, `PH-07/Repair/local-community` |
| Keep, reform or replace: now, and in the long run | Worse | yes | The long-run economy question no longer fits its answers. | `PH-04/Common/1`, `PH-04/Common/2`, `PH-05/Common/1`, `PH-05/Common/2` |
| What matters morally in nature: animals, ecosystems, every living thing, species, only humans | Worse | yes | "Has moral value" became "can". | `EN-03/Common/1`, `EN-03/Common/2`, `EN-03/Clarify/1`, `EN-03/Repair/species-standing`, `EN-03/Repair/humans-only` |
| OWNER. Duty to obey the law: the rule, a pointless address law, then "the laws of any government that exists today" | Worse | yes | The owner's complaint stands, and the answers no longer fit the stem. | `S1.b/Common/1`, `S1.b/Clarify/1`, `S1.b/P87/duty` |
| OWNER. Steep income tax during, and after, a move away from capitalism | Unchanged |  | Lightly reworded. Still shown to everyone, still assumes the person wants to leave capitalism. | `EC-16/D07g/transition`, `EC-16/D07g/endpoint`, `EC-16/Common/1` |
| OWNER. Small local producers: a shopping preference | Unchanged |  | Two lamps in place of "goods". Still a shopping choice. | `EC-25/Common/1`, `EC-25/D07c/equal-terms` |
| OWNER. Who holds legal title to a worker-run factory's equipment | Unchanged |  | Not revised. | `EC-02/D08b/title`, `EC-02/D07b/main-control`, `EC-01/Common/1/Detail` |
| Why private ownership is fair: checklist, then the same four reasons as single choice | Unchanged |  | Not revised. | `EC-07/Common/1`, `EC-07/D07b/main-reason` |
| What people should receive in your ideal economy, three times | Unchanged |  | Only the transition follow-up was revised. | `EC-09/Common/1`, `EC-09/D07b/main-basis`, `EC-09/Repair/need-endpoint-scope` |
| Land ownership: allowed forms, then most common form | Unchanged |  | Not revised. | `EC-06/Common/1`, `EC-06/D07b/main-title` |
| Duty to care for nature: checklist, first reason, then one reason as an agree item | Unchanged |  | One light edit. | `EN-05/Common/1`, `EN-05/D07/main-reason`, `EN-05/D08/inherit`, `EN-05/D07g/places` |
| Ownership mix: welcome, most often, next few years, transition, share today | Unchanged |  | Not revised. | `EC-01/Common/1/Preference`, `EC-01/Common/1/Detail`, `EC-01/Common/6`, `EC-01/Explore/1`, `EC-01/D08b/majority` |
| Political speech: reasons to restrict, then an offensive-views item | Unchanged |  | Not revised. | `S2.a/Common/1`, `S2.a/Clarify/1` |
| Should a state that enforces law exist? | Unchanged |  | Not revised. | `S1.c/Common/1`, `S1.c/Clarify/1`, `S1.c/D08/state` |
| May government collect compulsory taxes at all? | Unchanged |  | Not revised. | `EC-16/Common/1/Other`, `S1.f/Common/1` |
| One-party rule | Unchanged |  | Not revised. | `S5a.a/Common/1`, `S5a.d/Common/1`, `S5a.d/D07b/one-party` |
| Customs in public life: newcomers, then long-settled minorities | Unchanged |  | Almost the same words, same answers. | `BE-15/Common/1`, `BE-15/Clarify/1` |
| May foreign-born people live here permanently? | Unchanged |  | Not revised. | `BE-17/Common/1`, `BE-17/D08b/residence` |
| Lawful, peaceful protest can be justified | Unchanged |  | A permitted march. Still something nearly everyone accepts. | `S6.b/Common/1`, `S6.b/Repair/lawful` |
| What should you, or the country, pay: habitat, emissions, nature in general | Unchanged |  | Light edit to one. | `EN-01/Common/1`, `EN-01/Explore/1`, `EN-01/D07/general-cost` |
| OWNER. Who may own a business: ideal economy, then the United States today | Improved |  | The four "today" questions are now real cases and no longer echo the "ideal" ones. The time frames agree. /public and /coop under D08b still ask the same thing once more. | `EC-01/Common/1`, `EC-01/Common/2`, `EC-01/Common/3`, `EC-01/Common/4`, `EC-01/D07c/today-investor`, `EC-01/D07c/today-working`, `EC-01/D07c/today-coop`, `EC-01/D07c/today-public`, `EC-01/D08b/public`, `EC-01/D08b/coop` |
| OWNER. Legal limits on the governing party: abstract, and asked three ways | Improved |  | The movement and leader questions are clearer. The party question still says "institutions". | `S5b.a/D07g/party`, `S5b.a/D07b/ruler-limits`, `S5b.a/D07g/movement` |
| OWNER. Highway blockade, three times: opposing stricter climate laws / no cause given / supporting them | Improved | yes | No longer reads as a repeat. But P10b pleads for the protesters, so the two halves do not match. | `P10b`, `N6`, `P10a` |
| OWNER. Web designer refuses a campaign: opposing same-sex marriage / general rule / supporting it | Improved | yes | A web designer and a recording studio. No longer a repeat, and no longer a clean mirror. | `P3b`, `N1`, `P3a` |
| OWNER. A state holds back police help: immigration law / general rule / gun law | Improved | yes | One side has Congress acting and a state declining. The other has agents asking troopers. Several facts differ. | `P1b`, `N4`, `P1a` |
| OWNER. Extending emergency powers: president / governor after the danger / governor during it | Improved | yes | Flash floods and a dam failure. More than the danger now differs. | `S5b.e/Common/1`, `S5b.e/Cases/2`, `S5b.e/Cases/1` |
| Campus speaker: "end nearly all immigration" / general rule / "end nearly all limits on immigration" | Improved | yes | A lecture and a town hall. Several facts differ. | `P7a`, `N5`, `P7b` |
| Bookkeeper fired for marching: supporting legal abortion / general rule / opposing it | Improved | yes | Different jobs, photo and video, and only one says the march had "no connection to work". | `P4b`, `N2`, `P4a` |
| Election ads: oil company / any organization / labor union | Improved | yes | "The law should limit" on one side, "Election law should cap" on the other. | `P8a`, `N3`, `P8b` |
| Look for a job to keep the benefit: rural county / large city / the rule itself | Improved | yes | P9a now says why place matters. P9b lacks the matching line. | `P9a`, `P9b`, `EC-12/Clarify/1` |
| Emergency spending: border wall / offshore wind; the rule is S5b.a/Common/1 | Improved | yes | Close to parallel still. Wording order differs. | `P2a`, `P2b`, `S5b.a/Common/1` |
| Ignoring the Supreme Court: abortion order / gun order; the rule is S5b.a/Common/2 | Improved | yes | Clinics and licensing offices. Close to parallel. | `P6b`, `P6a`, `S5b.a/Common/2` |
| Sex discrimination in hiring: female accountant / male accountant / allowed / favored | Improved | yes | A woman site supervisor and a man scheduler. Trade and job now differ as well as sex. | `SO-04/Cases/2`, `SO-04/Cases/1`, `SO-04/Common/1`, `SO-04/Common/1/Preference` |
| Economic reform methods: checklist, then the same list as single choice | Improved |  | The coalition framing makes "which leads" clear. Same answer list, still about 290 to 370 questions later. | `EC-24/Common/1`, `EC-24/D07b/main-route` |
| Profit: who is entitled, then who gets most | Improved |  | "Surplus" and "payout rule" read differently from "rightful claim". Still far apart. | `EC-04/Common/1`, `EC-04/D07b/main-recipient` |
| Who controls a large company: checklist, then single choice | Improved |  | The help line now says "the last word when the parties disagree". That is the distinction I asked for. Still far apart. | `EC-02/Common/1`, `EC-02/D07b/main-control` |
| "Whose approval should it need?": up to five times with nearly the same checklist | Improved | yes | Each case is now a different firm and decision. The main question lost its definition of "major decision". | `EC-02/Cases/1`, `EC-02/Common/1`, `EC-02/Common/1/closure`, `EC-02/Common/1/leadership`, `EC-02/Cases/2` |
| Who guarantees essential services: checklist, then single choice | Improved |  | The checklist is now about one region's medical care. | `EC-11/Common/1`, `EC-11/D07b/main-guarantor` |
| Who belongs to the nation: six single choices, then the same six as a checklist (the reverse case) | Improved |  | Six different people in place of six matching stems. The checklist still repeats them about 270 to 390 questions later. | `BE-13/Common/1`, `BE-13/Common/2`, `BE-13/Common/3`, `BE-13/Common/4`, `BE-13/Repair/Relevance-5`, `BE-13/Repair/Relevance-6`, `BE-13/Clarify/1` |
| How output is decided: three questions, then one choice among the same three | Improved |  | Targets and agreements now have cases. | `EC-08/Common/1`, `EC-08/Common/2`, `EC-08/Common/3`, `EC-08/Repair/main-endpoint-mechanism` |
| Who decides on investment: four questions, one choice, then a sixth | Improved |  | Clearer stems. Same overlap. | `EC-03/Common/1`, `EC-03/Common/2`, `EC-03/Common/3`, `EC-03/Common/4`, `EC-03/D07b/main-finance`, `EC-03/D07e/communes` |
| Paying to protect a habitat: 0.5% / 2% of income, after a question that asked the most you would pay | Improved |  | A prairie and dunes. They no longer look alike. EN-01/Common/1 still largely settles both. | `EN-01/Cases/1`, `EN-01/Cases/2`, `EN-01/Common/1` |
| Hearing loss: temporary / permanent | Improved | yes | Loud music and a gymnast's wrist. They no longer look alike, but the comparison of harm is gone. | `S4.a/Cases/1`, `S4.a/Cases/2` |
| New farm treatment: harm for a season / for decades | Improved | yes | Grain storage and a shoreline. Product, place and harm all differ. | `EN-11/Common/1`, `EN-11/Cases/1`, `EN-11/Cases/2` |
| One food parcel: needs unequal / needs equal | Improved | yes | Home repair and emergency lodging. Help, need and timing all differ. | `BE-03/Cases/2`, `BE-03/Cases/1` |
| Reading everyone's messages: credible warning / routine investigation | Improved |  | Clear, short scenes. Still settled by S3.b/Common/1. | `S3.b/Common/1`, `S3.b/Cases/2`, `S3.b/Cases/1` |
| Tax for a road: busy commuter road / only road to a remote village, plus the same power in general twice | Improved |  | Real reasons for each repair. | `S1.f/Cases/2`, `S1.f/Cases/1`, `S1.f/Common/4`, `S1.f/Common/4/Duty` |
| Stopping mass killing: in general, with ground troops, with air strikes, with civilian deaths | Improved |  | Ground troops and air strikes are gone; the cost in American lives remains. | `W2b.a/Common/1`, `W2b.a/Cases/2`, `W2b.a/Cases/1`, `W2b.c/Common/2` |
| A treaty ally is attacked: five times | Improved |  | Clearer. Still asked five times. | `W2a.c/Cases/2`, `W2a.c/Common/1`, `W2a.c/Cases/1`, `W2a.c/Repair/recommended-response`, `W2a.b/D07/ally-duty` |
| Punish when it does no good: fence, bookkeeper, and the rule twice | Improved | yes | A falsified record in place of the bookkeeper. Seriousness and kind of crime both change. | `O5.a/Cases/1`, `O5.a/Cases/2`, `O5.a/Common/2`, `O5.a/Common/1` |
| School reading program: failing / meeting its goals | Improved | yes | A dispatch center and a library. Service and stakes now differ. | `PH-03/Cases/2`, `PH-03/Cases/1` |
| UN says no: act alone / act with other countries | Improved |  | "On its own" and "join a coalition" now stand out. | `W2b.b/Clarify/1`, `W2b.b/Repair/after-refusal-with-partners` |
| Reflecting sunlight: lab research, outdoor trials, large-scale use | Improved |  | A sealed chamber, a patch of cloud, many countries. Each stage is now plainly different. | `EN-12/Repair/sunlight-reflection-research`, `EN-12/Repair/sunlight-reflection-trials`, `EN-12/D07/sunlight-reflection-use` |
| AI hiring: test on past data, limited trials, routine use | Improved |  | Same. Each stage is now plainly different. | `EN-12/Repair/hiring-ai-research`, `EN-12/Repair/hiring-ai-trials`, `EN-12/D07/hiring-ai-routine` |
| "What should the law say about X?" then "I favor X", seven times | Improved |  | A different company or job in each. Less repetition, more reading. | `BE-09/Common/1`, `BE-09/Common/1/Preference`, `BE-09/Common/2`, `BE-09/Common/2/Preference`, `EC-15/Common/1`, `EC-15/Common/1/Preference`, `EC-15/Common/2`, `EC-15/Common/2/Preference`, `EC-15/Common/3`, `EC-15/Common/3/Preference`, `EN-02/Common/2`, `EN-02/Common/2/Preference`, `EN-02/Common/3`, `EN-02/Common/3/Preference` |
| Stopping a peaceful protest for its message: a checklist box, then the same thing as an agree item | Improved |  | Names the message: the mayor should resign. Still the same as a box in the checklist. | `S2.c/Common/1`, `S2.c/D07b/viewpoint` |
| Everyone's claim to land and resource value: four versions | Improved |  | A spring and a mineral deposit. The equal-share claim still appears twice. | `EC-06/07/rent`, `EC-06/D07b/equal-resource-claim`, `EC-06/D07e/exclusive`, `EC-06/D08b/value` |
| Freedom as the starting point, twice | Improved |  | Adds a community project. Still close to S1.e/07/default. | `S1.e/07/default`, `S1.e/D07b/freedom-default` |
| "Can a private citizen justify using physical force to…": five versions in two places | Improved |  | Each reason now has a scene. | `S3.d/Repair/defense`, `S3.d/Repair/fraud`, `S3.d/Repair/welfare`, `S3.d/Repair/moral`, `S3.d/Repair/public` |
| "Who should have the final say on what ___ policy aims to achieve?": five in a row, sometimes right before the end | Improved |  | Each now shows a real choice of goals. Still five in a row, and still at the very end for some people. | `G4a.a/Common/1`, `G4a.a/Common/1/budget`, `G4a.a/Common/1/health`, `G4a.a/Common/1/education`, `G4a.a/Common/1/defense`, `G4a.a/Common/1/climate`, `G4a.a/D07e/authority` |
| "…should be a priority for reducing harm to the environment": five times, then funding clean technology | Improved | yes | More concrete. One no longer says what it is a priority for. | `EN-07.N/Common/1`, `EN-07.N/Common/2`, `EN-07.N/Explore/1`, `EN-07.N/Explore/2`, `EN-07.N/Explore/3`, `EC-14/D07g/innovation` |
| Wild land: a public forest, private wilderness, land in general | Improved |  | Light edit to one case. | `EN-08/Common/1`, `EN-08/Clarify/1`, `EN-08/D07/main-approach` |
| OWNER. A species against economic gain: the rule, then "an expansion" of nobody knows what | Improved |  | Resorts and a lizard. The closing line still says "the expansion". | `EN-01/Clarify/1`, `EN-09/D08/habitat` |
| I favor limits on factory pollution / government may limit factory pollution | Improved |  | Adds homes near the factories. | `EN-02/Common/1`, `S1.f/Repair/environment-regulation` |
| States and schools, twice | Improved |  | The later question now says "Set aside who decides graduation requirements". | `G1.a/Common/1`, `G1.a/Repair/education-delivery` |
| States having the final say in some areas | Improved |  | Clearer wording. Still about 250 questions apart. | `G1.b.powers/07/reserved`, `G1.a/D07b/state-decisions` |
| Public votes on laws, four times | Improved |  | One example added. | `G5.a/Common/1`, `G5.b/Common/1`, `G5.a/D07b/more-direct`, `G5.a/D07i/regular` |
| Must the US follow an international vote it lost? Six versions | Improved | yes | Four now have real cases. The veto question got harder to read. | `W1.a/Common/1`, `W1.a/Explore/1`, `W1.a/D07/veto-principle`, `W1.a/D07j/consent`, `W1.a/D07k/vital-veto`, `W1.a/D08/delegated` |
| Running for mayor: minority religion, then no religion | Improved | yes | A town's majority faith and a city charter. The two halves differ more than before. | `C4a.c/Common/1`, `C4a.c/Clarify/1` |
| Ten years in the country: citizenship, permanent residence, no legal status | Improved |  | Each person now wants something specific. | `BE-11/Common/2`, `BE-11/Repair/PermanentResidence`, `BE-11/D07b/without-status` |
| Refugees who cannot safely return home: a duty question, then four policies with one opening | Improved |  | Four different situations in place of one repeated opening. | `BE-10/Common/1`, `BE-10/Repair/Policy-elsewhere`, `BE-10/Repair/Policy-settlement`, `BE-10/Repair/Policy-temporary`, `BE-10/Repair/Policy-quota` |
| Government keeping up national culture | Improved |  | The tradition question is now about one that is dying out. | `BE-14/Common/1`, `BE-14/D07b/culture`, `BE-14/D07g/inheritance` |
| Are foreign-born residents a threat? | Improved |  | Clearer. | `BE-18/Common/1`, `BE-18/D08/threat` |
| Should policy favor marriage? Three versions | Improved |  | The third question now has a debate that explains it. | `CU-04/Common/1`, `CU-04/D07e/marriage`, `CU-04/D07k/public-reasons` |
| Duty to the poor: the privileged, government, those who can afford it | Improved |  | Help that costs little is now spelled out. | `CU-10/Common/1`, `CU-10/Clarify/1`, `CU-10/Repair/PrivateDuty` |
| Nation before other loyalties | Improved |  | The family question now has a case. | `C8.a/Common/1`, `C8.a/D07b/nation-first`, `BE-05/D07b/main-loyalty` |
| Men's authority over women is unjust / should end | Improved |  | A husband's veto makes the second concrete. | `SO-12/Common/1`, `SO-12/Common/2` |
| Handgun license and exception lists: at home, then in public | Improved |  | Each now has a moment: a checklist, an application. | `SO-09/Repair/HomeLicense`, `SO-09/Repair/CarryLicense`, `SO-09/Common/1/Conditions`, `SO-09/Clarify/1/Conditions` |
| Promoting traditional morals: institutions, officials, programs, schools | Improved |  | Three different programs. | `C3a.c/Common/1`, `CU-06/Repair/Example`, `CU-06/Repair/Funding`, `CU-06/Repair/Schooling` |
| Refusing a lawful order to leave a closed park / building / square | Fixed |  | The later question is now about a closed curb lane. It reads as a different decision. | `S3.e/Common/2`, `SO-08/Explore/1`, `S3.e/Repair/sanction-range` |
| Depending on someone with unchecked power | Fixed |  | Landlord, employer and licensing official are now three people. | `S1.e/Common/3`, `S1.e/D07g/private-dependence`, `S5b.f/D07k/challenge` |

**Judged distinct, no action:** Citizenship by birthplace / by a citizen parent, Grounds to read messages / to search a home, Refusing a transfusion / final say over your body, Flood work order / right to refuse, Marijuana / cocaine at home, Private courts / private policing, President blocked by the legislature / by the court, Protest blocks emergency access / slows traffic, Immigration priority for ancestry / for family, National self-government: a right, after a vote, every nation, my nation, New nuclear plants / closing existing ones. The mirror pairs in this list are covered under "Mirror pairs no longer mirror".

## Files

All in `/home/claude/qb/pass2/`: `Polyaxis-Question-Bank-Fix-Proposal.md`, `rewrites.json`, `root-order.json`, `check-order.ts`, `scenarios.*.proposed.json`, `wording-only.*.proposed.json`, `carry-from-cases-1.*.json`, `pair-cards-measurement-note.md`, `diff-7e424dd-b3a23a4.md`, `paths/` and the scripts.
