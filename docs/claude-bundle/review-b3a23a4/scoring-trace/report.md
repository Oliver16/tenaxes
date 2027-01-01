# What each answer changes in Polyaxis results

Measured on `7e424dd0a64501c0000a4b083e2f1382ea2f6c69`. Checked against `b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb`: nothing scoring-relevant changed, so every result below stands (section 7). Everything ran locally on synthetic answers.

## 1. Main results

1. **The survey spends most of its questions on something measurable.** 371 of 701 slots can change a profile grade. Another 150 set a band but never moved a grade. 110 showed no effect anywhere.
2. **On a typical path, 44 to 54 questions have no demonstrable effect** (about 8 to 9%; 88 on the path built to open the most follow-ups). 35 of these are asked of everyone.
3. **All 19 proposed drops are confirmed.** No rule, policy check, band, tension or gate reads them. Dropping them has one side effect that needs a fix first (section 6).
4. **The two EC-16 transition questions never moved a grade.** Gating them is safe for grades, but the proposed gate is too loose (section 4).
5. **The scorer has a hearing-loss rule whose result users never see.** The display step hides it (section 3).
6. **The new scenario edition asks 276 questions again in an update. 50 of them are class D.** 15 of the 19 proposed drops are on that list.

## 2. Method and limits

**Pipeline.** Answers go through the real `route()`, then the real Python `score()`, then the real `buildGenome` and `presentProfiles`. Grades here are the ones the page shows, after `presentProfiles`.

**Validation.**
- For all 10 baselines, the HTTP endpoint (`api/d8_score.py`, run on localhost) returned the same JSON as the local call.
- All 10 baselines passed the completeness check and `validGenome`.
- Python ports of routing and presentation, used for the wider runs, matched TypeScript on 820 profile grades and 4,964 re-routed answer sets.
- The fast pair runner matched the TypeScript runner on all 130 fields compared (5 pairs, 2 baselines).
- Hand check, ECON.07: rule ECON.07.783 needs "agree" to transition and "disagree" to endpoint. The socialist baseline answers sa/sd. Its rule is supported; changing endpoint to agree lists it as a conflict. Bands EC-16~8 and ~9 then read +100 and +50, as their maps say.

**Baselines (10).** Social democrat, conservative, libertarian, socialist, religious traditionalist, middle of the road, cross-pressured, most follow-ups, authoritarian nationalist, green decentralist. I wrote the answers for 222 always-asked questions that no catalog rule reads. A script chose the rest to fit each persona's target profiles. They are plausible constructions, not real respondents.

**What was swept.**

| Run | Scope | Sampled? |
|---|---|---|
| Single answers | Every other option, each checklist toggle, unsure and skip, for every slot on each of the 10 baselines: 34,746 re-scores | No |
| Wider sets | 180 slots that gate something or that the scorer reads and had not moved a grade, on 82 profile-targeted sets and 300 random mixes | Checklists: single picks and removals only |
| Nested checks | 23 setups for slots read only inside a narrow policy check, on 392 sets | Yes, constructed conditions |
| Pairs | 690 pairs; joint grid of both answers for 407 | 283 pairs use single sweeps only (marked in `pairs.csv`) |

**Limits.**
- In a changed answer set, newly opened follow-ups stay unanswered, as you asked. 12 slots moved a grade in the 10 baselines only through routing.
- "No effect" for the 106 class D slots that no live scorer code reads is established from the code as well as by test. For the other 4 it is only "never seen": `EC-04/D07c/bailout`, `EC-08/Clarify/1`, `EC-15/Common/3/Preference`, `S3.d/Explore/1`.
- Every answer is also repeated as text in the topic drill-down. I did not count that echo as a contribution.
- Frequencies come from synthetic sets. They do not estimate how often real people would see a change.

## 3. Classes and named pairs

| Class | Meaning | Slots | Share of questions asked |
|---|---|---|---|
| A | Can change a profile grade | 371 | 57.9% |
| B | Sets a visible band; no grade change found | 150 | 24.8% |
| C | Changes only explanation, follow-up detail or a tension prompt | 68 | 8.3% |
| D | No effect found | 110 | 8.8% |
| E | Only opens another question | 2 | 0.2% |

Of the 371 in A, 283 moved a grade in the 10 baselines. Another 81 did so only in the wider sets, and 7 only under constructed conditions. 98 of the 283 did so in just one or two baselines. No slot moved any band but its own.

**Class E:** `S3.e/Common/2` (opens `SO-08/Explore/1`, which is D) and `BE-07/Clarify/1` (opens `BE-07/Clarify/2`, also D). So both chains end in nothing.

**Class D, asked of everyone (35):** `EC-01/D07c/today-investor`, `EC-01/D07c/today-working`, `EC-02/Cases/1`, `EC-02/Cases/2`, `EC-04/D07c/bailout`, `EC-05/D07g/private-power`, `EC-09/Clarify/1`, `EC-13/D07g/proprietors`, `EC-14/D07g/innovation`, `EC-15/Common/3/Preference`, `EC-25/D07c/equal-terms`, `EN-01/Cases/1`, `EN-01/Cases/2`, `BE-01/D07g/ethnicity`, `BE-03/Cases/1`, `BE-03/Cases/2`, `C3a.a/Explore/1`, `C4b.a/Cases/1`, `C4b.a/Cases/2`, `CU-04/D07g/birth`, `O5.d/Common/1`, `S3.b/Cases/1`, `S3.b/Cases/2`, `W2b.c/D07g/negotiation`, and T1, T2, T5, T7 to T14.

**Class D, conditional (75):** mostly "Conditions", "Duty" and "Preference" follow-ups. The full list is in `slots.csv` (class = D).

### Pairs the owner named

| Pair | Second question moves a grade the first does not? | Band | Verdict |
|---|---|---|---|
| Profit claim, then payout (`EC-04/Common/1`, `EC-04/D07b/main-recipient`) | Yes: ECON.05. Also moves AUTH.CL, ECON.01, ECON.11 | Second sets EC-04~2; the checklist sets none | Both earn their place. It is a repeat in feel, not in effect |
| Reform methods, then lead method (`EC-24/Common/1`, `EC-24/D07b/main-route`) | No: only ECON.04, in 1 baseline, which the first also moves | Second sets EC-24~1 | Mostly redundant for grades; it is kept for its band |
| Sunlight reflection, 3 questions | Only large-scale use does (OUT.03, 1 baseline) | One each: EN-12~7, ~8, ~9 | Research and trials add a band each and no scorer reading |
| AI hiring, 3 questions | None does | One each: EN-12~4, ~5, ~6 | Three bands, never read by the scorer |
| School prayer (`P5a`, `P5b`) | No | None | Deliberate mirror. Adds only a "paired cases" prompt |
| Value conflicts (`PH-02/Common/1`, `PH-02/D07/values-conflict`) | No new profile, but it moves OUT.15 in all 10 baselines after any first answer | PH-02~3 | Earns it. OUT.15.679 reads both |
| Hearing loss (`S4.a/Cases/1`, `S4.a/Cases/2`) | No | None | Adds only principle-and-case prompts |

**Hidden hearing-loss result.** If someone says protection is "one good reason, but not enough alone" and then agrees to intervention in `S4.a/Cases/2` and `S4.a/Clarify/1`, the scorer upgrades hard paternalism (AUTH.PAT) from hidden to a narrow finding. That happened in all 10 baselines. `presentProfiles` then hides it, because the same answer counts as opposing the profile's only defining belief. `S4.a/Cases/1` is not read by the scorer at all.

**If a mirror were replaced:** P5 would lose its two paired-case prompts. S4.a cases would lose their flags against `S4.a/Common/1`, and Cases/2 also feeds the hidden rule above. PH-02 would lose OUT.15.679 and band PH-02~3.

## 4. Owner-flagged items

### Income tax during and after a transition (`EC-16/D07g/transition`, `/endpoint`)
- **Readers:** one rule only, ECON.07.783 (Marxism, typical): "steeply progressive, as a step in the transition only". It is supported by agree + disagree. It is opposed by disagree to the first, or agree to the second. Each also sets a band (EC-16~8, EC-16~9). No tension reads them.
- **Grades:** none moved. I tried all 36 combinations on 70 sets for all ECON profiles, eco-socialism and progressivism. Single changes on 382 sets moved nothing either.
- **Is a premise-rejecting "disagree" misread? Yes, in the detail.** It counts as opposing a Marxist belief. The profile then lists it under "Typical beliefs you oppose". The bands show "Oppose", and both count as differences in comparisons. Social democracy and the other socialist profiles do not read either answer.
- The reverse error also occurs. A respondent who dislikes the idea but answers agree then disagree (as my religious traditionalist does) is credited with a typical Marxist belief.
- **Gate.** The proposal uses `PH-04/Common/1` or `/2` = replace. That lets through my libertarian, authoritarian nationalist and cross-pressured baselines, because "replace the system" does not say with what. Add a second condition: `EC-01/Common/1/Detail` is worker_coop, consumer_coop, public, community, social_mix or common. In the 10 baselines only the socialist and green sets then see them.
- **Cost of gating:** a `when` condition and a move out of `roots`. No scoring rule or scorer version change is needed, since missing answers are already handled. The two bands go blank for everyone else. Existing complete results hit the same update problem as drops (section 6).
- **Cost of replacing:** a new option set or meaning needs a new rule for ECON.07.783, a new band map, and a version bump. Old answers would not mean the same thing.

### "Today" against "ultimately" ownership

| Pair | Baselines on a different side | Effect of the "today" answer |
|---|---|---|
| investor (`Common/1`) | 3 of 10 | None. Nothing reads it |
| working (`Common/2`) | 4 of 10 | None. Nothing reads it |
| coop (`Common/3`) | 7 of 10 | Social democracy (ECON.03) in 1 baseline |
| public (`Common/4`) | 7 of 10 | Social democracy (ECON.03) in 1 baseline |

**The scorer never compares "today" with "ultimately".** There is no rule or tension for a difference, so agreement or disagreement between them is ignored. today-coop and today-public matter only through ECON.03.600, which needs agreement to both and a private-led answer to `EC-01/Common/6`. When they matter, the level matters, not the contrast with the earlier answer.

### Other flagged slots

| Slot | Finding |
|---|---|
| `EC-25/D07c/equal-terms` | D. Nothing reads it. `EC-25/Common/1` sets the band and feeds four profiles |
| P2, P6, P7 pairs | **Combined by the scorer.** It averages both answers in one rule family (constitutional limits for P2 and P6, speech for P7). They move real grades. Replacing one side changes what the average means |
| P1, P3, P4, P5, P8, P9, P10 pairs | **Not read by the scorer.** The site compares them in review prompts only |
| N1 to N6 | **Confirmed:** each is the only source of its band, X.1 to X.6. The scorer reads none. Removing one leaves that band permanently blank |
| `S5b.e/Cases/1`, `/2` | C. Each is compared with `S5b.e/Common/1` in a prompt. They are not compared with each other |
| `C4b.a/Common/1` | B. Only source of band C4b.a~1; no scorer reader |
| `C4b.a/Cases/1`, `/2`, `/Common/1/Conditions` | D, all three |
| `G4a.a/Common/1/` budget, health, education, defense, climate | A. Technocracy (AUTH.TEC) reads each |
| `G4a.a/D07e/authority` | A. Required for technocracy, and it opens the five domain questions |
| `EC-11/D08b/health` | A, weakly: Third Way (ECON.17) in 1 of 382 wider sets |
| `EC-11/D08b/school` | C. Read by Third Way; changed only its explanation |
| `EC-02/D08b/title` | A. Collectivist anarchism (ECON.11); sets EC-02~3 |
| `S5b.a/D07g/party` | B. Typical rule for Marxism-Leninism; no grade change in 382 sets |
| `SO-08/D08/authority` | B. Populist radical right (SOC.03) detail only |
| `EN-09/D08/habitat` | A. Deep ecology (OUT.02); no band |
| `S1.b/P87/duty` | A. The only defining question for philosophical anarchism (AUTH.PH) |

### The late D07 and D08 block
The 110 D07 roots at index 402 and later are confirmed. There are 113 D07 slots in all.

| Block | A | B | C | D |
|---|---|---|---|---|
| D07 (113) | 84 | 16 | 1 | 12 |
| D08 (19) | 15 | 3 | 1 | 0 |

So the block feels like a second lap but should not be cut as a block. Of the 81 D07/D08 slots with catalog rules, 32 add no rule of their own: every rule they feed also reads an earlier question. That is not the same as redundant, because many of those rules need both answers together ("AND"). 30 of the 32 are class A. The two that are not are `EC-16/D07g/endpoint` and `BE-11/D07b/without-status` (both B).

Seven only offer an either-or route into rules an earlier question already feeds, so they are the first to review for merging: `EC-04/D07b/ownership-income`, `CU-01/D07h/presumption`, `G5.a/D07b/more-direct`, `G5.a/D07i/regular`, `S1.a/D07k/limits`, `S2.c/D07b/viewpoint` and `S3.d/D07b/only-defense`. All are class A, so each needs its own check before any cut. Details are in `d07.json`.

## 5. Other findings, ranked by questions spent

| Group | Questions | Evidence |
|---|---|---|
| T1, T2, T5, T7 to T14 | 11, always | D. No reader of any kind |
| "Conditions" checklists | 39 D, conditional | D, with exceptions such as `C3b.a/Common/1/Conditions`, which can move political secularism |
| `/Duty` after "allowed" | 8 D, conditional | D |
| Case pairs: EC-02, EN-01, BE-03, C4b.a, S3.b | 10, always | D, both sides of every pair |
| Single late items: EC-05, EC-09, EC-13, EC-14, EC-25, BE-01, CU-04, W2b.c | 8, always | D |
| `EN-12` research and trials (AI and sunlight) | 4, always | B, no scorer reader |

**Repeat pairs where the second adds nothing:** `EC-02/Cases/1`+`/2`, `EN-01/Cases/1`+`/2`, `BE-03/Cases/1`+`/2`, `C4b.a/Cases/1`+`/2`, `S3.b/Cases/1`+`/2`, and `EC-15/Common/3`+`/Preference`.

**Pairs that repeat but earn it:** `EC-01/Common/1/Preference` then `/Detail`; `EC-02/Common/1` then `main-control`; `EC-11/Common/1` then `main-guarantor`; `EN-05/Common/1` then `main-reason`; `EC-09/Common/1` then `main-basis`. In each the later single choice moves grades the checklist did not.

`pairs.csv` covers all 690 pairs, including every pair within the second reviewer's groups and candidate list.

## 6. Drops, replacements and freed questions

### The 19 drops: confirmed, each one
`EC-01/D07c/today-investor`, `EC-01/D07c/today-working`, `EC-25/D07c/equal-terms`, `EN-01/Cases/1`, `EN-01/Cases/2`, `C4b.a/Cases/1`, `C4b.a/Cases/2`, `S3.b/Cases/1`, `S3.b/Cases/2`, `S1.f/Common/2/Duty`, `S1.f/Common/3/Duty`, `S1.f/Common/4/Duty`, `S1.f/Clarify/2/Duty`, `S1.f/Explore/1/Duty`, `S1.f/Explore/2/Duty`, `EC-16/Common/2/Duty`, `EC-16/Clarify/1/Duty`, `EC-02/Common/1/closure`, `BE-01/D07g/ethnicity`.

All are D. None appears in any catalog rule, scorer code, band, case, prompt or gate. Removing all 19 together left the full 82-profile scorer output identical on 70 sets. Only the drill-down text lines go.

The colleague's further 10 "read by nothing" are also D: `BE-03/Cases/1`, `BE-03/Cases/2`, `EC-02/Cases/1`, `EC-02/Cases/2`, `EC-13/D07g/proprietors`, `EC-14/D07g/innovation`, `W2b.c/D07g/negotiation`, `C3a.a/Explore/1`, `EC-09/Clarify/1`, `O5.d/Common/1`.

**Fix needed before any drop or gate.** At `b3a23a4`, `prepareUpdate` throws if a saved result contains an answer that is no longer on the route. I simulated the 19 drops: a complete old result then has 581 of 596 answers on route, and the update throws "Incomplete source result". The "Update your survey" offer would disappear for existing results. By reading the code, "Edit a copy" has a similar path check; I did not run it. Prune retired slots first, then check completeness. Also keep the slot records in `questions`, or `validateAnswers` will reject old answers.

### What the 11 trade-off questions would need
The cheapest honest reading is a review prompt against an existing principle, as T3, T4 and T6 already have. It needs a `prompts` entry in `genome-readings.json` and a new readings version. It needs no scoring rule, band or comparison change. My suggested partners (not built or tested):

| Item | Trade-off | Compare with |
|---|---|---|
| T1 | Factory loan or ambulances | `EC-04/D07c/bailout`, which would itself gain a reader |
| T2 | Rent cap or more building | `EC-13/Common/1` |
| T5 | Illegal evidence | No close principle. Needs a new reading on evidence and rights |
| T7 | Child's transfusion | No close principle; `S1.d.body/D07b/principle` is about adults. Needs a new reading on parents and child welfare |
| T8 | Hate march route | `S2.c/D07b/viewpoint` |
| T9 | Vote against a religious school | `G6.c/Common/1` |
| T10 | Power line or town vote | `G1.c/D07b/spillover` |
| T11 | Leaking classified proof | `G5.c/Common/1` |
| T12 | Medical school place | `EC-09/D07b/main-basis` is a weak fit. Better a new reading on merit and public need |
| T13 | Brother or better candidate | `BE-02/Common/1` |
| T14 | Farmworker visas and pay | `BE-07/Common/1` |

### What each kind of change requires

| Change | Needs |
|---|---|
| Reword with the same construct and codes | Wording edition only |
| New scenario, same codes, different construct | Not honest under the old rule. New slot ID, or new rule and version |
| Give a D slot a prompt | Readings version |
| Add or remove a visible band | Comparison version too. Saved shares must match the exact list of 412 bands, or they fail validation |
| Let a slot affect a profile | New rule, scorer rebuild and results version |

### Where a freed question would add most
- **Profiles resting on one defining question (9):** collective defense, legal moralism, hard paternalism, philosophical anarchism, religious conservatism, civic republicanism, military restraint, moral objectivist, value monist. Another 14 have a single defining belief read from two or three questions.
- **Defining beliefs read from one question:** 157 of 276.
- **Questions carrying the most of those alone:** `EC-04/Common/1` and `EC-08/Repair/main-endpoint-mechanism` (8 each), then `S1.c/Common/1` (7). These should not be cut.
- **Hard to reach:** absolute monarchism, Marxism-Leninism, anarcho-communism, mutualism, anarcho-capitalism, syndicalism, Georgism and the populist radical right never appeared in the 10 baselines or 300 mixes. Each can be reached with targeted answers, so none is impossible.
- **Too easy to get:** in 300 random mixes, radicalism appeared in 277, moral objectivist in 217 and civil libertarianism in 205. Random mixes should not fit an outlook that often. These need a second discriminating question more than a new topic does.
- **Bands:** 352 of 412 have no case or follow-up, and the scorer never reads 81 of those.

## 7. What changed by `b3a23a4`

**Nothing that affects scoring.** Git object IDs are identical for `d8_runtime`, `api/d8_score.py`, `bank.generated.json`, `bank.ts`, `catalog.json`, `slot-map.json`, `taxonomy.json`, `genome-readings.json`, `profile-presentation.ts`, `genome-view.js`, `genome.ts` and `review-rules.json`. No option code differs in the scenario edition. The 10 baselines gave the same raw grades, bands and tensions on the new commit, and the same displayed grades with original or scenario wording.

**How editions interact with scoring.**
- The edition changes only the words. The same rules score both, and the scorer never receives the edition.
- An old result keeps its old wording and score. An old draft stays in its original edition, and mixed editions are refused.
- "Take the update" keeps unchanged and wording-only answers and asks the other 276 edited slots again. In my baselines it keeps 355 to 393 answers and opens 226 to 249 questions.
- So an answer to an old scenario is not rescored under a new scenario, except for the 62 slots marked wording-only. Those are carried over as equivalent.
- **Gap:** shared positions carry no edition. An old-wording result and a new-wording result compare as if they had answered the same question.

**Some mirrors are no longer minimal pairs.** P5a is still about prayer, but P5b is now a film on abolishing capital punishment. `S4.a/Cases/2` is now a gymnast's wrist, not hearing loss. The prompts still fire, with a new note that the situations differ in more than one way. A split answer no longer isolates viewpoint or permanence. The same applies to P2, P6 and P7 in smaller ways, and there the scorer still averages both answers.

## 8. Not verified
- Real respondents, the live site, and the database.
- Joint answer grids for 283 of the 690 pairs. Their single-answer effects are exact; an effect that appears only when both change could be missed.
- The suggested prompts, gates and replacement questions. None was built.
- The full single-answer sweep was not repeated on `b3a23a4`, because its inputs are identical.

## Files
All in `/home/claude/qb/scoring/`: `slots.csv`, `pairs.csv`, `baselines/`, `targeted/`, `sweep10.jsonl`, `wide.json`, `deep.json`, `d07.json`, and `scripts/`. The TypeScript runners are in `work/` and `work2/`.
