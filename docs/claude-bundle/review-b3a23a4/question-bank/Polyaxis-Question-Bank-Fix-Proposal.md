# Polyaxis question bank: recommended fixes, second version

For the engineer who owns routing, scoring and versions. Based on commit `b3a23a4`. It replaces the version written for `7e424dd`. Nothing here has been committed or deployed.

## 1. Summary

The 338 rewrites made the survey read better. They did not change its shape. The same questions still come in the same order, and the late block is still there. This package fixes the order, puts look-alikes on one screen, repairs 28 of the rewrites and adds the questions the owner approved. **It cuts nothing.** A typical left-leaning path goes from 614 screens to about 509.

**Owner decisions built in**

- Each person gets their own order. There is no single order for everyone.
- No question is cut until the scoring review reports. Before one goes, we look for a better use for its screen.
- A question nothing reads is a sign that scoring is missing something.
- Duty to obey is three questions: in principle, toward one's own government, and toward a government that abuses rights.
- Say exactly what a question is about, even if that makes it longer.
- A full copy of answers may be kept in the browser, with a notice and a delete button.
- The first eight new questions are approved.

## 2. What to change

| Tier | What | Slots | Needs | Who |
|---|---|---|---|---|
| 0 | Notices, draft safety, browser copy, late add-ons | 8 | Nothing from scoring | Claude: page. ChatGPT: drafts, routing |
| 1 | 112 modules, 128 checked orders | all 547 roots | Ships with Tier 2 | ChatGPT, from `root-order.json` |
| 2 | 27 pair cards, 43 grids | 199 | Agreement on the measurement note | Claude |
| 3 | Wording | 55 | A yes on the checked items; a new edition | Claude |
| 4 | Gates, 19 candidates to repurpose, 21 questions to connect | 42 | Scoring review | ChatGPT |
| 5 | 8 approved questions, 2 on duty, 2 behind the gate | new | Rules, readings, edition | Claude writes, ChatGPT scores |

"Slot" means a question's permanent ID. "Root" means a question everyone is asked.

### Tier 0. Notices and safety

- **Say when an edit opens questions behind the person,** and offer the way back.
- **Do not treat a missing draft as a new one.** `readDraft` in `Survey.tsx` still turns a 404 into an empty draft. Show "We can't find your saved answers" with a retry, and confirm before starting over.
- **Keep a full copy of answers in the browser.** Notice: "We keep a copy of your answers in this browser so you don't lose them. Anyone who uses this browser could see them." Button: "Delete the copy on this device". Delete it on sign-out too.
- **Ask the eight late add-ons where they belong.** `bank.ts` lines 107 to 109 still add them after everything else. `root-order.json` gives each a place.
- **Name the edition in comparisons.** Results from the two editions are compared today with no mark.

### Tier 1. An order for each person

**How it works.** The bank is split into small modules. Each holds everything that refers to, follows from or resembles another question in it, and opens with a one-line lead. The modules are mixed differently for each person, under fixed rules.

**Rules every order must pass**

- Every module appears once, whole.
- A module that depends on another comes later (the list is in `prerequisites`).
- No subject returns until at least four other modules have passed.
- No more than nine screens in a row on one subject, or eight with one kind of answer, on any of the ten test paths.
- On all ten paths, exactly the same questions are asked as today.

**A set of 128 checked orders, or a generator run for each person?** I recommend the set. The generator that made it is `build-order.py`.

|  | 128 checked orders (recommended) | Generate one per person |
|---|---|---|
| Proof | Every order was checked before release | Only a sample can be. Each new one must be checked as it is made |
| Store | A number from 0 to 127 | The seed, and the generator's version forever |
| Variety | A given module can appear almost anywhere | Unlimited, for little gain |
| If the bank changes | New file, new layout number | Old seeds give different orders unless old code is kept |
| Measuring order effects | Many people per order | No two people alike |

**What to store**

| Field | Set | Note |
|---|---|---|
| `layout` | When the draft is created | `2` for modules. Drafts already started stay on `1`, today's order and page |
| `orderId` | When the draft is created | 0 to 127, picked at random by the server. Never by the page |
| `pairFirst` | When the draft is created | One bit for each of the 27 cards: which half comes first |
| `edition` | When the draft is created | As now |

- **Resume:** read all four from the draft. Never pick again.
- **Two tabs or two devices:** the first write wins. The second request gets the stored values back and uses them.
- **Saving to an account:** the values move with the answers. If the account already has a draft, keep that draft's own values.
- **Update your survey:** the new draft gets a new `orderId`. The old result keeps its own.
- **Result:** copy all four into it, so order effects can be measured.
- **Lost values:** if a layout 2 draft has no `orderId`, stop and report it. Do not guess.

**How the checker proves it.** `check-order.ts` loads the real bank and its real `route()`. It first shows that its own router gives the same result on ten full answer sets. Then it runs all 128 orders against the first three rules and against all ten sets. The run limits are enforced when `build-order.py` picks the orders. All checks pass. Ten paths cannot cover every combination of answers, so the page should also refuse to finish while any required question is open.

| Ten paths | Today | Example order (number 0) |
|---|---|---|
| Longest run on one subject | 10 to 15 questions | 7 to 9 screens |
| Typical run | 1 | 4 to 5 |
| Subject changes | 280 to 287 | 111 |
| Returns to a topic with no lead | 172 to 183 | 0 |
| Longest run of one answer type | 23 | 7 to 8 |

**Order effects are a cost.** Two people may see a question early or late. Across many people that evens out. For two friends it does not. The methodology page should say so.

**Parts.** Mark seven parts at module boundaries: "Part 3 of 7. A good place to pause." Keep "about 90 minutes" and never give a question count. In the progress map, fill each column from the bottom and remove the moving marker. It would jump around in a mixed order.

### Tier 2. Cards and grids

**Pair card.** The rule first, if there is one. Then a scenario. Then "You said {answer}. Now…" with a one-tap "Same answer" and the full scale. Lines are in Appendix A. The measurement question is in `pair-cards-measurement-note.md` and needs agreement first.

**The halves must match again.** The switch line says "Everything else is the same". In the new edition that is no longer true for most pairs. `scenarios.with-cards.proposed.json` brings back the earlier matched wording for pairs and grid rows. Release it **with** the cards, not before. On its own it would bring the repetition back.

**Grid.** One question, one row per item, "Same for all", and any row can be changed. Stack the rows on a phone. Text is in Appendix B.

Keep N1 to N6. Each is the only source of a result band.

### Tier 3. Wording

Two files follow the `scenarios.json` format. Both pass the repository's own tests in a scratch copy (22 of 22: patch, copy, layout, storage and profile tests).

| File | Entries | Carried from 08.9 | Changed since cases-1 | of which carry / ask again | When |
|---|---|---|---|---|---|
| `scenarios.now.proposed.json` | 347 | 79 | 55 | 25 / 30 | First. Needs no new page |
| `scenarios.with-cards.proposed.json` | 208 | 59 | 193 | 45 / 148 | Together with cards and grids |

**These are a new edition.** Your own rule says never to edit cases-1 in place. `storage.ts` accepts only `cases-1`, so it must learn the new name first. `carry-from-cases-1.*.json` lists which cases-1 answers still hold. Do **not** use `survey-copy.proposed.json` from my first package. It would change the old edition under finished results.

**What is in them.** Of my 50 earlier rewrites I dropped 25, because your versions are as good. 19 cover questions you left alone. 28 entries repair revisions that failed (reasons in Appendix C). 6 more make vague subjects explicit. Two help lines tell people who like things as they are how to answer.

**Rule for every question from now on:** name the thing, the actor and the place. Longer is fine. More complicated is not.

**These need a yes from the scoring side,** because the claim may move slightly: `EC-02/D08b/title`, `G4a.a/D07e/authority`, `CU-10/Common/1`, `S2.a/D07e/regeneration`. Also all 28 repairs: old answers to them should be asked again, except where the carry file says otherwise.

### Tier 4. Nothing is cut yet

**A. Nineteen candidates.** They look like leftovers. Each is matched to a better use for its screen. None has a strong enough case to be dropped with nothing in its place.

**Scoring evidence, the same for all 19: pending.** The scoring review has not reported. Its data so far (ten answer sets) shows no effect on any grade, band, prompt or comparison. My own runs of the real scorer on 20 answer sets agree: removing all 19 changed nothing, and neither did 1,429 trials of other answers. Both used the wording at `7e424dd`; the scorer and the codes have not changed since.

| Candidate, as shown now | What it repeats | Better use for the screen | Status |
|---|---|---|---|
| `EC-01/D07c/today-investor`: "A US bicycle-parts maker wants to raise money by selling shares. Over the next few years, people who won’t work there should be allowed to buy those shares." | `EC-01/Common/1`: "In the economy I ultimately want, outside investors should be allowed to own businesses." | `NEW/home-buyers`. Limits on large owners, in a live case | approved |
| `EC-01/D07c/today-working`: "A family runs a US printing shop and wants to pass ownership to the relatives who work there. Over the next few years, families that operate a business should be allowed to own it." | `EC-01/Common/2`: "In the economy I ultimately want, people should be allowed to own businesses that they or their families run." | `NEW/property-reasons`. What makes something yours: a deed, or use and work | draft |
| `EC-25/D07c/equal-terms`: "Two lamps are equally well made and cost the same. I would prefer to buy the one made by a small local producer." | Nothing word for word. It is a shopping choice, next to questions about policy | `NEW/last-store`. The same concern for small firms, as a public decision with a price | approved |
| `EN-01/Cases/1`: "A town can pay landowners for permanent conservation agreements that would keep a threatened native prairie from being plowed. I would support the program at an annual cost of 0.5% of my household’s income." | `EN-01/Common/1`: "What is the most your household should pay each year to permanently protect a threatened habitat?" (Nothing / Above zero through 1% of household income / Over 1% of household income / Other factors determine my limit) | `NEW/flood-town`. Nature against homes | approved |
| `EN-01/Cases/2`: "A wildlife agency can buy and permanently protect coastal dunes threatened by construction. I would support the program at an annual cost of 2% of my household’s income." | `EN-01/Common/1`: "What is the most your household should pay each year to permanently protect a threatened habitat?" (Nothing / Above zero through 1% of household income / Over 1% of household income / Other factors determine my limit) | `NEW/nature-reasons`. Clean energy against untouched land, a split inside green politics | draft |
| `C4b.a/Cases/1`: "A city barred members of one racial group from its job training program decades ago. It has now set up a compensation fund. Who should qualify?" (Use race as one eligibility criterion / Use evidence of exclusion regardless of race / Offer no compensation / Another approach) | `C4b.a/Common/1`: "When a public institution pays compensation for past racial exclusion, how should it decide who qualifies?" (Use race as a criterion / Use harm alone, regardless of race / No compensation / Vary the rule by type of exclusion) | `NEW/repair-neighborhood`. Who is owed repair: victims, heirs or the whole group | approved |
| `C4b.a/Cases/2`: "A public housing authority is compensating people for past racial exclusion from city housing. What should someone have to show to qualify?" (Use race as one eligibility criterion / Use evidence of exclusion regardless of race / Offer no compensation / Another approach) | `C4b.a/Common/1`: "When a public institution pays compensation for past racial exclusion, how should it decide who qualifies?" (Use race as a criterion / Use harm alone, regardless of race / No compensation / Vary the rule by type of exclusion) | `NEW/university-places`. Race or income as the basis for help | draft |
| `S3.b/Cases/1`: "During a routine investigation of a theft, police want to read the private messages of everyone in a neighborhood. They have no grounds to suspect any particular resident. They should be allowed to examine the messages." | `S3.b/Common/1`: "What should police need before reading someone's private messages without permission?" (They should never be able to / Good reason to suspect that person / A serious threat, even if that person isn't a suspect / They shouldn't need a reason) | `NEW/face-cameras`. Watching everyone in public places | approved |
| `S3.b/Cases/2`: "Police receive a credible warning of an imminent attack at a neighborhood event. They have no grounds to suspect any particular resident. They should be allowed to read the private messages of everyone in the neighborhood." | `S3.b/Common/1`: "What should police need before reading someone's private messages without permission?" (They should never be able to / Good reason to suspect that person / A serious threat, even if that person isn't a suspect / They shouldn't need a reason) | `NEW/value-conflict`. Tracking in an emergency that is not a crime | draft |
| `S1.f/Common/2/Duty`: "For protection from physical attack, it should be a government duty to require residents to pay for police services." | `S1.f/Common/2`: "Government should be allowed to require residents to fund a police service that protects people from physical attack." | `NEW/duty-own-government`. Duty to one's own government (owner's request) | asked for, wording new |
| `S1.f/Common/3/Duty`: "If people in a private dispute cannot agree on a settlement, government should be obligated to provide courts whose decisions bind both sides, even if one side refuses to take part." | `S1.f/Common/3`: "Government should be allowed to run courts whose decisions both sides in a private dispute must follow, even if one side refuses to take part." | `NEW/duty-abusive-government`. Duty under a government that abuses rights (owner's request) | asked for, wording new |
| `S1.f/Common/4/Duty`: "Funding public road construction and upkeep through a tax on residents should be a government obligation." | `S1.f/Common/4`: "Government should be allowed to collect taxes from residents to build and maintain public roads." | `NEW/road-tax`. How much the public owes a few people in a costly place | draft |
| `S1.f/Clarify/2/Duty`: "When someone breaks a contract they entered freely, the government should have a duty to enforce it through the courts, even if the breach involves no fraud." | `S1.f/Clarify/2`: "Government should be allowed to enforce a voluntary contract in court when one side breaks it without committing fraud." | `NEW/loan-program`. What people are owed when a machine decides | approved |
| `S1.f/Explore/1/Duty`: "If private schools can teach math however they choose, government is failing in its duty to set a minimum teaching standard." | `S1.f/Explore/1`: "Government should be allowed to set a minimum standard for how private schools teach math." | `NEW/freedom-default`. When the state may set standards for a job | draft |
| `S1.f/Explore/2/Duty`: "A government that lets workers with private retirement savings opt out of public pension payments is failing in its duty to require contributions." | `S1.f/Explore/2`: "Government should be allowed to make workers pay into a public pension even if they already have private retirement savings." | `NEW/hearing-loss`. Protecting adults from their own choices | draft |
| `EC-16/Common/2/Duty`: "Even when other taxes bring in enough revenue, the federal government should be required to collect an annual tax on each person’s net wealth above $10 million." | `EC-16/Common/2`: "Congress is considering a new revenue option. The federal government should be allowed to tax the part of a person’s net wealth above $10 million each year." | `NEW/top-tax`. How steep income tax should be | approved |
| `EC-16/Clarify/1/Duty`: "Even where other taxes already fund public services, government should be required to tax the rental value of land alone, excluding buildings and improvements." | `EC-16/Clarify/1`: "A lot with an apartment building would have rental value even if it were empty. Government should be allowed to tax that land rental value separately from the building and other improvements." | `NEW/equal-claim-land`. Who owns the value of natural resources | draft |
| `EC-02/Common/1/closure`: "A company plans to stop making a product whose sales have fallen and close the factory that makes it. Whose approval should it need to close the plant?" (Investors or their representatives / Employees or their union / Public authorities / The local community / Company management / Another decision maker) | `EC-02/Cases/1`: "A clothing maker could lower costs by a fifth by moving its factory to another region. The move would eliminate 300 jobs in a town of 6,000. Whose approval should be needed?" (Investors or their representatives / The workforce or its unions / Public authorities / An owner who works in the company / The local community / Another decision maker / No fixed decision maker) | `NEW/firm-approval-cases`. Who can stop monitoring at work | draft |
| `BE-01/D07g/ethnicity`: "My ethnic community and my religious community both ask me to take on commitments I cannot do at the same time. I should usually honor the commitment to my ethnic community first." | Nothing word for word. It assumes the person has both communities | `NEW/nation-belonging`. Birth or upbringing as the basis of belonging | draft |

Two cautions. The eight "Duty" candidates are seen only by people who agreed that the action is allowed, and several would share one grid, so replacing them adds more than it frees. And the fuller text of each new question is in Appendix D.

**B. Twenty-one substantive questions feed nothing.** This is a finding for the scoring owner, not a list of cuts. They were not forgotten: `slot-map.json` marks nearly all of them "named" or "revise" and says to keep the choice without drawing a general conclusion. That caution is right. But T3, T4 and T6 show a middle way. Review prompts compare them with a stated principle. Nobody did that for the other eleven. `T12` is the first question everyone sees.

| Slot | What it measures | Read it with | Helps describe | Proposed use |
|---|---|---|---|---|
| `T12` | Merit against community need when a place is scarce | `EC-09/Repair/need-endpoint-scope` | Classical liberalism, Social liberalism, Communitarianism | New band "Merit or need for a scarce place". It is the first question everyone sees, and its answer goes nowhere. |
| `T1` | Jobs in one firm against a basic public service | `EC-14/Common/1` | Social democracy, Capitalism, Ordoliberalism | Prompt: supports targeted or direct help for firms, but keeps the ambulances. |
| `T2` | Protecting people housed now against people who come later | `EC-10/Common/1` | Social democracy, Capitalism, Classical liberalism | New band "Rent limits". No band is about rent limits today. |
| `T5` | Limits on police against convicting the guilty | `S3.b/Common/1` | Civil libertarianism, Constitutionalism, Positive retributivism | New band "Evidence from an illegal search". The slot map files it under the purpose of punishment (O5.a). Police powers fits better. |
| `T7` | Family faith against a child's life | `S1.d.body/D07b/principle` | Civil libertarianism, Hard paternalism, Religious conservatism | New band "Overriding parents to save a child". Keep apart from rules about adults. |
| `T8` | Free assembly for hateful views, with a route limit | `S2.c/D07b/viewpoint` | Civil libertarianism, Social liberalism | Prompt only. Both answers allow the march, so it must not count as support for banning it. |
| `T9` | Majority vote against a minority's religious freedom | `G6.c/Common/1` | Constitutionalism, Direct democracy, Populism | Prompt: wants binding majority power, but overturns this rule, or the reverse. |
| `T10` | A town's vote against a benefit to millions | `G1.c/Common/1` | Subsidiarity, Direct democracy, Green politics, Ecomodernism | Prompt: puts local decisions first, but builds the line. |
| `T11` | Duty to the law against exposing wrongdoing | `S1.b/Common/1` | Philosophical anarchism, Civil libertarianism, Authoritarianism | Prompt in the duty-to-obey group: accepts a duty to obey, but would leak the records. |
| `T13` | Family loyalty against fair hiring | `BE-02/Common/1` | Communitarianism, Traditional conservatism, Cosmopolitanism | Case for band BE-02~1, Family priority. It tests the claim with a real cost to a stranger. |
| `T14` | Gains for migrants and farms against pay of some citizens | `BE-07/Common/1` | National conservatism, Populist radical right, Cosmopolitanism, Capitalism | Prompt: wants fewer admissions, but allows these visas, or the reverse. |
| `BE-03/Cases/1` | Citizen or foreigner at equal need | `BE-03/Common/1` | Cosmopolitanism, Civic nationalism, National conservatism | Case for band BE-03~1. A lottery means no priority. |
| `BE-03/Cases/2` | Citizen or foreigner when the foreigner needs it more | `BE-03/Common/1` | As above | Case for BE-03~1. Choosing the citizen shows strong priority. |
| `EC-02/Cases/1` | Who must approve moving a factory | `EC-02/Common/1` | Democratic socialism, Market socialism, Capitalism, Syndicalism | Case for band EC-02~2. Add "management" to the answers first; the list leaves it out. |
| `EC-02/Cases/2` | Who must approve automation | `EC-02/Common/1` | As above | Case for EC-02~2, with the same added answer. |
| `EC-13/D07g/proprietors` | Protecting small firms from fair competition | `EC-13/Common/1` | Distributism, Ordoliberalism, Capitalism | New band "Protecting small firms". The clearest gap of the 21, since small ownership is central to Distributism. |
| `EC-14/D07g/innovation` | Public money for clean technology | `EC-14/Common/1` | Ecomodernism, Green politics, Free-market environmentalism | New band "Public funding of green technology". |
| `W2b.c/D07g/negotiation` | Talks before force, as a preference | `W2b.c/D07/nonmilitary-first` | Military restraint, Institutional internationalism | Detail for band W2b.c~2. Nearly everyone will agree, so give it no weight alone. |
| `C3a.a/Explore/1` | Practical reasons for laws on family life | `C3a.a/Common/2` | Social conservatism on secular grounds, Political secularism, Religious conservatism | Prompt with C3a.a/Common/2. Social conservatism on secular grounds is about exactly this. |
| `EC-09/Clarify/1` | Extra income for extra need, above the basics | `EC-09/Repair/need-endpoint-scope` | Communism, Social democracy | Case for band EC-09~1. The slot map already marks it as usable for a number. No band uses it. |
| `O5.d/Common/1` | Which sentencing goals come first | `O5.d/Explore/1` | Restorative justice, Positive retributivism | Ranking detail for bands O5.d~1 to ~4. Use it to settle ties between goals the person accepts. |

Let none of these move a grade at first. Start with prompts and named bands, then decide from real answers. Until then the survey should not imply that they affect the result.

**C. Gate two.** `EC-16/D07g/transition` and `/endpoint` still assume the person wants to leave capitalism. Ask them only after "Replace the system" in `PH-04/Common/1` or `/2`, in the wording in Appendix D. They feed bands EC-16~8 and EC-16~9 and one Marxism rule. In ten test sets the gate changed no grade, but it changed other output in seven. Those bands must be allowed to read "not asked".

### Duty to obey: one module, separate questions

Lead: "Obeying the law: when is it a duty". Plain choices, not a ladder.

**1. In principle** (`S1.b/Common/1`, same codes, agree scale). Proposed wording:

> **Suppose a law was passed in the proper way. That alone gives me a moral duty to obey it, even if I think the law is pointless.**

Same claim as now, in plainer words. It feeds Philosophical anarchism, so confirm it before use. It is not in the proposed files.

**2. Your own government** (new)

> Now think about the government of the country where you live.
>
> **Do you have a moral duty to follow its laws, even when no one would ever find out?**
>
> ○ Yes, all of them  
> ○ Yes, except laws that are seriously unjust  
> ○ No. This government has not earned it  
> ○ No. No government could earn it  
> ○ Another view  

**3. A government that abuses rights** (new)

> A government jails its critics and has canceled elections. It still has ordinary laws, such as paying taxes and registering cars.
>
> **Do people there have a moral duty to follow those ordinary laws?**
>
> ○ Yes, all of them  
> ○ Only laws that protect other people, such as traffic rules  
> ○ No. That government has lost the right to be obeyed  
> ○ No. No government has that right  
> ○ Another view  

**4. Does any government have this right?** (`S1.b/P87/duty`, same codes). Keep it only while scoring needs it:

> **Think of all the governments in the world today. Does at least one of them have a real right to be obeyed, so that people there have a moral duty to follow its laws just because they are laws?**
>
> ○ Yes, even for people who never agreed to be governed by it  
> ○ Only for people who personally agreed to obey it  
> ○ No government today has that right, though a personal promise can still bind someone  
> ○ Another view  

| Decision for scoring | My suggestion |
|---|---|
| Can question 2 answer question 4? | Partly. Either "Yes" means at least one government has the right, which is code `yes`. Then question 4 can be skipped. "No. No government could" is close to `none`. "This government has not earned it" has no old code, so ask question 4 |
| `S1.b/Clarify/1`, the yearly address rule | It is the case behind question 1 and is used as detail for band S1.b~1. Keep it until the scoring review reports. Then its screen can pay for question 2 or 3 |
| What ends the duty? | `S1.a/Clarify/1` already lists the conditions for people who say government must earn the right. Do not ask twice |
| The ladder display | Remove `S1.b/P87/duty` from `displaySteps` in `genome-map.ts`. One count in `survey-layout.test.mjs` changes |

### Tier 5. Approved new questions

The owner has approved these eight. I evened out the answers in `NEW/flood-town`, because only one of them named its downside. The scenarios are unchanged.

| New question | What it measures | Takes the screen of |
|---|---|---|
| `NEW/repair-neighborhood` | Who is owed repair: victims, heirs or the whole group | `C4b.a/Cases/1` (when released) |
| `NEW/flood-town` | Nature against homes when money is fixed | `EN-01/Cases/1` (when released) |
| `NEW/home-buyers` | Limits on large private owners in a live case | `EC-01/D07c/today-investor` (when released) |
| `NEW/last-store` | Small producers against lower prices, as a public decision | `EC-25/D07c/equal-terms` (when released) |
| `NEW/face-cameras` | Security against privacy in public places | `S3.b/Cases/1` (when released) |
| `NEW/loan-program` | What people are owed when a machine decides | `S1.f/Clarify/2/Duty` (when released) |
| `NEW/top-tax` | How steep income tax should be | `EC-16/Common/2/Duty` (when released) |
| `NEW/ally-starts-war` | Whether duty to an ally depends on who started it | Room freed by the cards and grids |

Each needs a rule, a reading and a label **before it is asked**. Otherwise we add eight more questions that feed nothing.

### Screens per path

| Path | Today | Cards and grids | Plus gate, 8 approved and 2 on duty | If all 19 are also swapped |
|---|---|---|---|---|
| all-not-sure | 550 | 451 | 459 | 464 |
| left-social-democrat | 614 | 501 | 509 | 513 |
| libertarian | 582 | 480 | 490 | 494 |
| maximal-ceiling | 692 | 575 | 585 | 588 |
| maximal-plausible | 682 | 565 | 575 | 578 |
| mixed-populist | 606 | 496 | 504 | 508 |
| religious-traditionalist | 610 | 502 | 510 | 514 |
| right-conservative | 601 | 494 | 502 | 506 |
| socialist-anticapitalist | 599 | 492 | 502 | 506 |
| technocratic-centrist | 637 | 521 | 529 | 532 |

A card or grid counts as one screen. Nothing is removed in the second and third columns. Cards and grids free about 100 screens, and the new questions use ten of them.

## 3. What ships together

| Release | Contents | New edition? |
|---|---|---|
| 1. Repairs | Tier 0. `scenarios.now` | Yes, text only |
| 2. New layout | Tiers 1 and 2 with `scenarios.with-cards`, leads, parts, map, stored order | Yes, text and layout |
| 3. New questions | The gate, the eight, the two on duty, their rules and readings | Yes, and scoring |
| 4. Reuse | Readings for the 21. Swaps for the 19, one by one, after the scoring review | Yes, and scoring |

- **Order never ships without cards and grids.** Look-alikes would sit next to each other unexplained.
- **Drafts in progress finish on the old layout.**
- **Skip Release 1 if Release 2 is close.** Otherwise people who update twice are asked some questions twice.

## 4. Risks

- Side-by-side pairs measure a considered view, not an unnoticed double standard. See the measurement note.
- Grids invite one answer for every row. Record when "Same for all" is used.
- Order and wording can both move answers. Compare results across layouts and editions with care.
- In 60 tests, shuffling the order of stored answers never changed the scorer's output. That says nothing about how people answer.

## 5. Who owns what

| Claude | ChatGPT |
|---|---|
| Wording, leads, cards, grids, notices, mobile results fix | Routing, gates, scoring, versions, stored order and pair bits, methodology |

## 6. Still to decide

| # | Who | Question | Recommended |
|---|---|---|---|
| 1 | Owner | Are the two new duty questions right? | Yes |
| 2 | Owner | Are the drafts in Tier 4 worth writing rules for? | Decide after the scoring review |
| 3 | ChatGPT | Is the pair card a considered view, as in the note? | Yes |
| 4 | ChatGPT | 128 checked orders, or a generator? | 128 |
| 5 | ChatGPT | Is the duty mapping acceptable? | Yes, with question 4 kept for now |

## 7. Not verified

- No wording, card, grid or order has been tried on people.
- The scoring review has not reported. I used its data files.
- Cards and grids are not built, so the phone layout is a judgment.
- The proposed readings are suggestions. None has been run through the scorer.
- I alone checked the new questions for neutral wording.

## Files

| File | What it is |
|---|---|
| `rewrites.json` | One entry per affected slot, with current and proposed text, and all new questions |
| `root-order.json` | Modules, 128 orders, prerequisites, places for the late eight |
| `check-order.ts` | The checker |
| `scenarios.*.proposed.json`, `wording-only.*.proposed.json`, `carry-from-cases-1.*.json` | The two wording sets |
| `pair-cards-measurement-note.md` | For agreement before building cards |

---

# Appendices

## A. Pair cards

`{X}` is the first answer. The second line is for the reverse order. Rules marked * are scored in their own right.

- **P1** (side). Rule: `N4`. Steps: `P1b`, `P1a`
  - You said {X}. Now the new federal law limits gun sales instead of immigration. Everything else is the same.
  - You said {X}. Now the new federal law limits immigration instead of gun sales. Everything else is the same.
- **P2** (side). Rule: `S5b.a/Common/1` *. Steps: `P2a`, `P2b`
  - You said {X}. Now the president wants to build offshore wind farms instead of a border wall. Everything else is the same.
  - You said {X}. Now the president wants to build a border wall instead of offshore wind farms. Everything else is the same.
- **P3** (side). Rule: `N1`. Steps: `P3b`, `P3a`
  - You said {X}. Now the campaign supports same-sex marriage, and the designer refuses because of that. Everything else is the same.
  - You said {X}. Now the campaign opposes same-sex marriage, and the designer refuses because of that. Everything else is the same.
- **P4** (side). Rule: `N2`. Steps: `P4b`, `P4a`
  - You said {X}. Now the march was against legal abortion instead of for it. Everything else is the same.
  - You said {X}. Now the march was for legal abortion instead of against it. Everything else is the same.
- **P5** (side). Rule: `CU-05/Common/1` *. Steps: `P5a`, `P5b`
  - You said {X}. Now the essay argues the other way: that schools should bar teachers from leading prayer. Everything else is the same.
  - You said {X}. Now the essay argues the other way: that schools should let teachers lead prayer. Everything else is the same.
- **P6** (side). Rule: `S5b.a/Common/2` *. Steps: `P6b`, `P6a`
  - You said {X}. Now the order the Court struck down restricted gun sales instead of abortions. Everything else is the same.
  - You said {X}. Now the order the Court struck down restricted abortions instead of gun sales. Everything else is the same.
- **P7** (side). Rule: `N5`. Steps: `P7a`, `P7b`
  - You said {X}. Now the speaker wants the opposite: to let in nearly everyone who wants to come. Everything else is the same.
  - You said {X}. Now the speaker wants the opposite: to end nearly all immigration. Everything else is the same.
- **P8** (side). Rule: `N3`. Steps: `P8a`, `P8b`
  - You said {X}. Now a labor union is buying the ads instead of an oil company. Everything else is the same.
  - You said {X}. Now an oil company is buying the ads instead of a labor union. Everything else is the same.
- **P9** (setting). Rule: `EC-12/Clarify/1` *. Steps: `P9a`, `P9b`
  - You said {X}. Now the mill is in a large city with many other employers. Everything else is the same.
  - You said {X}. Now the mill is in a rural county with few other employers. Everything else is the same.
- **P10** (side). Rule: `N6`. Steps: `P10b`, `P10a`
  - You said {X}. Now the protesters want stricter climate laws instead of opposing them. Everything else is the same.
  - You said {X}. Now the protesters oppose stricter climate laws instead of wanting them. Everything else is the same.
- **sex-hiring** (side). Rule: `SO-04/Common/1` *. Steps: `SO-04/Cases/2`, `SO-04/Cases/1`
  - You said {X}. Now the accountant who is turned down is a man. Everything else is the same.
  - You said {X}. Now the accountant who is turned down is a woman. Everything else is the same.
- **S3.b** (severity). Rule: `S3.b/Common/1` *. Steps: `S3.b/Cases/2`, `S3.b/Cases/1`
  - You said {X}. Now there is no warning of an attack; it is a routine investigation.
  - You said {X}. Now police have a believable warning of an attack about to happen.
- **S4.a** (severity). Rule: `S4.a/Common/1` *. Steps: `S4.a/Cases/1`, `S4.a/Cases/2`
  - You said {X}. Now the hearing loss would be permanent. Everything else is the same.
  - You said {X}. Now the hearing loss would be temporary. Everything else is the same.
- **S5b.e** (severity). Rule: `S5b.e/Common/1` *. Steps: `S5b.e/Cases/2`, `S5b.e/Cases/1`
  - You said {X}. Now, thirty days after the flood, homes are still in immediate danger.
  - You said {X}. Now homes are no longer in immediate danger, though transportation is still disrupted.
- **EN-11** (severity). Rule: `EN-11/Common/1` *. Steps: `EN-11/Cases/1`, `EN-11/Cases/2`
  - You said {X}. Now the harm to the soil could last for decades. Everything else is the same.
  - You said {X}. Now the harm to the soil would end within a season. Everything else is the same.
- **EN-01** (severity). Rule: `EN-01/Common/1` *. Steps: `EN-01/Cases/1`, `EN-01/Cases/2`
  - You said {X}. Now it would cost 2% of your income instead of 0.5% ($1,200 a year on $60,000).
  - You said {X}. Now it would cost 0.5% of your income instead of 2% ($300 a year on $60,000).
- **BE-03** (severity). Rule: none. Steps: `BE-03/Cases/1`, `BE-03/Cases/2`
  - You said {X}. Now the family of fellow citizens has food for two more days. The family abroad still has none.
  - You said {X}. Now neither family has any food left.
- **O5.a** (severity). Rule: `O5.a/Common/2` *. Steps: `O5.a/Cases/1`, `O5.a/Cases/2`
  - You said {X}. Now it is a bookkeeper who took $20,000 from her employer. She too has paid it back, apologized, and will not do it again.
  - You said {X}. Now it is a man who smashed his neighbor's fence in anger. He too has paid, apologized, and will not do it again.
- **S1.f** (severity). Rule: `S1.f/Common/4` *. Steps: `S1.f/Cases/2`, `S1.f/Cases/1`
  - You said {X}. Now the tax would repair the only road to a remote village instead of a busy commuter road. Everything else is the same.
  - You said {X}. Now the tax would repair a busy commuter road instead of the only road to a remote village. Everything else is the same.
- **W2b.a** (severity). Rule: `W2b.a/Common/1` *. Steps: `W2b.a/Cases/2`, `W2b.a/Cases/1`
  - You said {X}. Now air strikes could stop the killing, with very little risk to US forces.
  - You said {X}. Now it would take ground troops, and several hundred US soldiers would be expected to die.
- **W2a.c** (severity). Rule: `W2a.c/Common/1` *. Steps: `W2a.c/Cases/2`, `W2a.c/Cases/1`
  - You said {X}. Now the neighbor has only seized a small island where no one lives. No one was killed.
  - You said {X}. Now the neighbor has invaded with its full army and is advancing on the capital. Thousands have been killed.
- **PH-03** (severity). Rule: `PH-03/Common/2` *. Steps: `PH-03/Cases/2`, `PH-03/Cases/1`
  - You said {X}. Now the reading program is already meeting its goals. Everything else is the same.
  - You said {X}. Now the reading program is failing: most students read below grade level. Everything else is the same.
- **C4b.a** (setting). Rule: `C4b.a/Common/1` *. Steps: `C4b.a/Cases/1`, `C4b.a/Cases/2`
  - You said {X}. Now the city kept people out of public housing instead of a training program. Everything else is the same.
  - You said {X}. Now the city kept people out of a training program instead of public housing. Everything else is the same.
- **EC-02** (setting). Rule: `EC-02/Common/1` *. Steps: `EC-02/Cases/1`, `EC-02/Cases/2`
  - You said {X}. Now the company is staying, but it wants new machines that would replace 300 workers.
  - You said {X}. Now the company wants to move the factory away, ending 300 jobs in a town of 6,000.
- **S2.c** (severity). Rule: none. Steps: `S2.c/Repair/access-response`, `S2.c/Repair/traffic-response`
  - You said {X}. Now emergency vehicles can get through; the protest only slows ordinary traffic.
  - You said {X}. Now the protest blocks the only route for emergency vehicles.
- **BE-15** (setting). Rule: none. Steps: `BE-15/Common/1`, `BE-15/Clarify/1`
  - You said {X}. Now think of minority communities that have been here for generations instead of newcomers.
  - You said {X}. Now think of newcomers instead of communities that have been here for generations.
- **C4a.c** (side). Rule: none. Steps: `C4a.c/Common/1`, `C4a.c/Clarify/1`
  - You said {X}. Now the candidate has no religion. Everything else is the same.
  - You said {X}. Now the candidate belongs to a minority religion. Everything else is the same.

"Side" pairs change who benefits, so always randomize them.

## B. Grids

- **outside-providers**: "When government pays for ___, which outside providers should it allow?"
  - Rows: Routine medical care (`EC-11/D08b/health`); Primary schools (`EC-11/D08b/school`)
  - Answers: For-profit and nonprofit · For-profit only · Nonprofit only · Neither · It depends · Shouldn't pay · No government
  - Seven options: use a selector per row, not columns.
- **who-runs**: "Who should run ___, no matter who pays? Pick all that apply."
  - Rows: Routine medical care (`EC-11/Common/2`); Primary schools (`EC-11/Common/3`)
  - Answers: Public agencies · Private businesses · Nonprofits · None of these
  - Pick-all in each row. The medical row now says "including independent doctors"; put that in the help line.
- **goal-domains**: "Who should have the final say on the goals of ___ policy?"
  - Rows: Taxes and spending (`G4a.a/Common/1/budget`); Health care (`G4a.a/Common/1/health`); Education (`G4a.a/Common/1/education`); National defense (`G4a.a/Common/1/defense`); Environment (`G4a.a/Common/1/climate`)
  - Answers: Voters · Elected officials · Specialists · Shared · Other
  - Help line: "This is about choosing the goal, not how to reach it."
- **institutions**: "In the long run, what should happen to ___ in the United States?"
  - Rows: Public schools (`PH-07/Common/2`); The laws and customs of family life (`PH-07/Repair/family`); Established religious organizations (`PH-07/Repair/religion`); Local community organizations (`PH-07/Repair/local-community`)
  - Answers: Keep as is · Reform · Replace · Keep parts, replace parts
  - Keep the line "This does not ask what government should do" on the religion row.
- **sunlight**: "One idea for cooling the planet is to reflect some sunlight back into space. What is your position on ___?"
  - Rows: Laboratory research (`EN-12/Repair/sunlight-reflection-research`); Small outdoor trials (`EN-12/Repair/sunlight-reflection-trials`); Large-scale use (`EN-12/D07/sunlight-reflection-use`)
  - Answers: Ban · Oppose, but allow · Neutral · Favor · Require
  - A true sequence. Keep the order fixed.
- **ai-hiring**: "Some employers want AI to decide which job applicants get considered. What is your position on ___?"
  - Rows: Testing it on past applications (`EN-12/Repair/hiring-ai-research`); Limited trials on real applicants (`EN-12/Repair/hiring-ai-trials`); Routine use (`EN-12/D07/hiring-ai-routine`)
  - Answers: Ban · Allow · Favor · Require
  - A true sequence. Keep the order fixed.
- **owners-ideal**: "In the economy I ultimately want, ___ should be allowed to own businesses."
  - Rows: Outside investors (`EC-01/Common/1`); People and families who run them (`EC-01/Common/2`); The workers, together (`EC-01/Common/3`); Government agencies (`EC-01/Common/4`); A trust for local residents (`EC-01/Common/5`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Add: "If you like the economy much as it is, answer for that."
- **owners-today**: "Now think of the United States today. ___ should be allowed to own businesses."
  - Rows: Outside investors (`EC-01/D07c/today-investor`); People and families who run them (`EC-01/D07c/today-working`); The workers, together (`EC-01/D07c/today-coop`); Government agencies (`EC-01/D07c/today-public`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Place straight after the first grid.
- **owners-role**: "What role should ___ have in the US economy today?"
  - Rows: Government-owned businesses (`EC-01/D08b/public`); Worker cooperatives (`EC-01/D08b/coop`)
  - Answers: Regular · Exceptions only · Allowed, no view · Discouraged · Banned
- **nation-factors**: "How much should ___ matter in deciding who belongs to the American nation?"
  - Rows: Shared ancestry (`BE-13/Common/1`); American cultural traditions (`BE-13/Common/2`); US citizenship (`BE-13/Common/3`); American political values (`BE-13/Common/4`); Living here (`BE-13/Repair/Relevance-5`); Calling yourself American (`BE-13/Repair/Relevance-6`)
  - Answers: No difference · Helps · Essential
  - Two stems say "Should … matter" and four "How much should … matter"; the grid removes that.
- **refugee-means**: "When refugees cannot safely return home, what should the US government do about ___?"
  - Rows: Paying for safety in another country (`BE-10/Repair/Policy-elsewhere`); Letting them settle here for good (`BE-10/Repair/Policy-settlement`); Protecting them here for a time (`BE-10/Repair/Policy-temporary`); Sharing them out among countries (`BE-10/Repair/Policy-quota`)
  - Answers: Rule out · Allow · Favor · Require
  - Last option spells out each policy today; "Require" is enough in a grid.
- **moral-tools**: "To promote traditional moral standards, what policy should government have on ___?"
  - Rows: Asking officials to set an example (`CU-06/Repair/Example`); Funding voluntary programs (`CU-06/Repair/Funding`); Teaching them in public schools (`CU-06/Repair/Schooling`)
  - Answers: Ban · Allow, though I oppose it · Allow · Favor · Require
- **care-roles**: "An adult cannot earn a living and has relatives nearby who could help. What responsibility falls to ___?"
  - Rows: Relatives (`CU-09/Repair/Family`); Charities and volunteers (`CU-09/Repair/Charity`); Government services (`CU-09/Repair/Government`); The person's own savings (`CU-09/Repair/Savings`); Their insurer, if they bought coverage (`CU-09/Repair/Insurance`)
  - Answers: First · Backup · None
  - Adjacent today, and it already reads as one scenario.
- **force-reasons**: "Can a private citizen justify using physical force to ___?"
  - Rows: Protect someone from an attack (`S3.d/Repair/defense`); Stop a fraud with no attack (`S3.d/Repair/fraud`); Stop an adult from taking a serious risk (`S3.d/Repair/welfare`); Enforce a moral rule; no one is harmed (`S3.d/Repair/moral`); Benefit the public; no immediate danger (`S3.d/Repair/public`)
  - Answers: Enough alone · Needs more · No
  - The last three rows open only for some answers to S3.d/Common/1. Show two or five rows.
- **visa-law**: "What should the law say about giving priority for permanent residence to people who ___?"
  - Rows: Have skills in short supply (`BE-09/Common/1`); Know American customs (`BE-09/Common/2`)
  - Answers: Forbid · Only with conditions · Allow · Require
  - Follow-up "conditions" lists stay as separate screens.
- **visa-favor**: "I favor giving priority for permanent residence to people who ___."
  - Rows: Have skills in short supply (`BE-09/Common/1/Preference`); Know American customs (`BE-09/Common/2/Preference`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Better merged into the next grid's five steps, but that changes codes.
- **visa-ties**: "Outside the refugee system, what should the law say about giving priority for permanent residence because of ___?"
  - Rows: Shared ancestry with most Americans (`BE-09/Clarify/1`); Close family already here (`BE-09/Clarify/2`)
  - Answers: Forbid · Rather not · Allow · Favor · Require
  - Adjacent today. "Most Americans" paraphrases "the country's established population"; check that it does not shift the meaning.
- **monopoly-law**: "One company controls a market, and no competitor can get in. What should the law say about ___?"
  - Rows: Regulators breaking it up (`EC-15/Common/2`); Government taking it over (`EC-15/Common/3`)
  - Answers: Forbid · Only with conditions · Allow · Require
  - EC-15/Common/1 (blocking a merger) is a different situation. Keep it separate.
- **monopoly-favor**: "If one company controls a market and no competitor can get in, I favor ___."
  - Rows: Splitting it up (`EC-15/Common/2/Preference`); Government taking it over (`EC-15/Common/3/Preference`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
- **wealth-tax**: "A yearly federal tax on the part of a person's net wealth above $10 million:"
  - Rows: Should be allowed (`EC-16/Common/2`); Should be required (`EC-16/Common/2/Duty`); I favor it (`EC-16/Common/2/Preference`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - The rows are claims about one tax, so no "Same for all".
- **land-tax**: "A tax on what land alone could rent for, leaving out buildings:"
  - Rows: Should be allowed (`EC-16/Clarify/1`); Should be required (`EC-16/Clarify/1/Duty`); I favor it (`EC-16/Clarify/1/Preference`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - The rows are claims about one tax, so no "Same for all".
- **state-powers**: "Government should be allowed to ___."
  - Rows: Make people pay for police (`S1.f/Common/2`); Settle private disputes in court, even if one side refuses (`S1.f/Common/3`); Tax people for public roads (`S1.f/Common/4`); Enforce contracts in court (`S1.f/Clarify/2`); Set a minimum standard for private-school math (`S1.f/Explore/1`); Make workers pay into a public pension (`S1.f/Explore/2`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Six long rows is the limit for one phone screen.
- **state-duties**: "You said government should be allowed to do these. Which must it do? Government has a duty to ___."
  - Rows: (the same rows, only those allowed above) (`S1.f/Common/2/Duty`); (the same rows, only those allowed above) (`S1.f/Common/3/Duty`); (the same rows, only those allowed above) (`S1.f/Common/4/Duty`); (the same rows, only those allowed above) (`S1.f/Clarify/2/Duty`); (the same rows, only those allowed above) (`S1.f/Explore/1/Duty`); (the same rows, only those allowed above) (`S1.f/Explore/2/Duty`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Second card. Shows only rows the person allowed.
- **pollution-powers**: "Government should be allowed to ___."
  - Rows: Tax residents to reduce pollution (`S1.f/Repair/environment-tax`); Make towns treat their wastewater (`S1.f/Repair/environment-provision`); Limit what private factories release (`S1.f/Repair/environment-regulation`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Adjacent today.
- **tax-types**: "As a lasting policy, what should government do about a tax on ___?"
  - Rows: Large estates, at death (`EC-16/Repair/estate-tax`); Most things people buy (`EC-16/Repair/consumption-tax`)
  - Answers: Rule out · Allow · Favor · Require
  - Adjacent today.
- **output-rules**: "In your ideal economy, what should the rules say about ___ deciding how much gets made?"
  - Rows: Government targets (`EC-08/Common/2`); Deals between businesses and towns (`EC-08/Common/3`)
  - Answers: Rule out · Allow · Favor · Require · Varies by industry
  - Follow-up lists stay separate.
- **president-checks**: "A president gives an order. ___. What should the president be able to do?"
  - Rows: The legislature lawfully blocks it (`S5b.a/Common/1`); The highest court rules against it (`S5b.a/Common/2`)
  - Answers: Must comply · Override in set cases · Ignore it
  - Adjacent unless a follow-up list opens. Place before P2 and P6.
- **econ-now-later**: "What should happen to America's economic system: who owns businesses, and how it is decided what gets made?"
  - Rows: Now (`PH-04/Common/1`); In the long run (`PH-04/Common/2`)
  - Answers: Small improvements · Major reforms · Replace
- **gov-now-later**: "What should happen to the rules for who can govern and how leaders are removed?"
  - Rows: Now (`PH-05/Common/1`); In the long run (`PH-05/Common/2`)
  - Answers: Keep · Reform · Replace
- **env-priorities**: "___ should be a priority for reducing harm to the environment."
  - Rows: Changing who owns major industries (`EN-07.N/Common/1`); Changing what pays off for businesses (`EN-07.N/Common/2`); Cleaner technology (`EN-07.N/Explore/1`); More say for local communities (`EN-07.N/Explore/2`); Households buying less (`EN-07.N/Explore/3`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
- **pay-hours**: "Which agreement should win on ___?"
  - Rows: Pay (`EC-19/Common/2/Pay`); Hours (`EC-19/Common/2/Hours`)
  - Answers: Her contract · Union's · Industry's · Best for her · Other
  - Adjacent, follow-up only.
- **appoint-policy**: "Who should have the final say on ___?"
  - Rows: Who gets the top government jobs (`S5b.d.appointments/Common/1`); Major national policies (`S5b.d.policy/Common/1`)
  - Answers: Head of government · Ruling party · Military · Legislature · Both must agree · Other
  - Adjacent today.
- **private-justice**: "Private providers or voluntary groups, not government, should run ___."
  - Rows: All courts (`EC-11/D07c/private-courts`); All policing (`EC-11/D07c/private-police`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Adjacent today.
- **family-policy**: "Should government encourage ___, stay neutral, or discourage it?"
  - Rows: Marriage (`CU-04/Common/1`); Having children (`CU-04/Common/2`)
  - Answers: Encourage · Stay neutral · Discourage
  - Adjacent today.
- **gap-goals**: "Reducing the gap in ___ should be a goal of public policy."
  - Rows: Income (`EC-10/Common/1`); Wealth (`EC-10/Clarify/1`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
- **gap-equal**: "Public policy should aim for nearly equal ___."
  - Rows: Incomes (`EC-10/Common/1/Detail`); Wealth (`EC-10/Clarify/1/Detail`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Second card, only for rows agreed to above.
- **household-cost**: "What is the most your household should pay each year to ___?"
  - Rows: Protect a threatened habitat for good (`EN-01/Common/1`); Cut national emissions in half in ten years (`EN-01/Explore/1`)
  - Answers: Nothing · Up to 1% of income · Over 1% · Depends
  - Follow-up lists stay separate.
- **sentence-goals**: "___ should be a goal of a sentence in its own right."
  - Rows: Helping offenders rejoin the community (`O5.d/Explore/1`); Preventing future crime (`O5.d/Repair/prevention`); Holding offenders accountable (`O5.d/Repair/accountability`); Publicly condemning the crime (`O5.d/Repair/denunciation`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - The four stems are worded differently today; this makes them one.
- **foreign-risk**: "___ put America's survival at risk, just by being foreign."
  - Rows: People born in other countries (`BE-18/Common/1`); Ideas from other countries (`BE-18/Common/2`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - Adjacent today.
- **technologies**: "What is your position on ___ in the United States?"
  - Rows: New nuclear power plants (`EN-12/Common/1`); Farms growing genetically modified food (`EN-12/Common/2`)
  - Answers: Oppose · Allow · Favor · Varies case by case
  - Adjacent unless a follow-up list opens.
- **privacy**: "What should police need before they ___ without permission?"
  - Rows: Read someone's private messages (`S3.b/Common/1`); Search someone's home (`S3.b/Clarify/1`)
  - Answers: Never allowed · Suspect that person · Serious threat · No reason needed
  - Labels differ slightly today. Place before the S3.b two-step card.
- **investment-role**: "I favor a big role in financing new businesses for ___."
  - Rows: Government investment agencies (`EC-03/Common/3`); Credit unions and cooperative banks (`EC-03/Common/4`)
  - Answers: Strongly disagree · Disagree · Neither · Agree · Strongly agree (5 dots with the two ends labeled)
  - The first says "deciding which businesses receive new financing", the second "financing new businesses". The grid wording flattens that; check with the scoring reviewer.
- **religious-courts**: "When should a religious court's decision be legally binding in ___?"
  - Rows: A family dispute (`C3b.b/Common/1`); A criminal case (`C3b.b/Common/2`)
  - Answers: Never · If all sides agree · Even if someone objects
  - Adjacent today.

## C. Wording changes since cases-1

### Repairs to the 338

- `EN-09/Common/2` (leading)
  - Question now: Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved. Should wealthy countries still treat economic growth as a goal in itself?
  - Question proposed: Should wealthy countries treat economic growth as a goal in itself?
  - Why: "Suppose rising output by itself tells you nothing about whether jobs, living standards or public services improved" argues for one answer before asking. It changes grades in 7 of 10 test sets.
- `PH-02/Common/1` (changes the question)
  - Question now: A city is designing a public square. Its plan aims to give people room to express themselves, fair access to space and protection from physical harm. Why do freedom, fairness and security matter in decisions like this?
  - Question proposed: Why do freedom, fairness and security matter?
  - Help now: none
  - Help proposed: Two values conflict when having more of one means giving up some of the other, even when both are properly understood.
  - Why: It asked why these values matter at all. It now asks why they matter "in decisions like this", about a public square. It changes grades in 10 of 10 test sets.
- `PH-04/Common/2` (answers no longer fit)
  - Question now: Once the United States has had time to carry out any changes you favor, how much should its basic rules for ownership and production differ from today?
  - Question proposed: In the long run, what should happen to America’s economic system, including who owns businesses and how decisions about production are made?
  - Why: "How much should its basic rules … differ from today?" is answered by "Limited improvements" or "Replace the system". It changes grades in 10 of 10 test sets.
- `P10b` (leading, and no longer matches P10a)
  - Question now: Opponents of stricter climate laws deliberately close a highway for two hours by sitting across the lanes. Nobody is hurt. The blockade should lead to arrests even though the protest was peaceful.
  - Question proposed: Opponents of stricter climate laws deliberately block a highway for two hours. Nobody is hurt. Police should arrest them for blocking the highway.
  - Why: "The blockade should lead to arrests even though the protest was peaceful" pleads for the protesters. P10a has no such clause.
- `S1.b/P87/duty` (harder than before; answers no longer fit)
  - Question now: Thinking about governments that actually exist today, does any have a standing moral claim to obedience even when a person has no separate reason to do what its law requires?
  - Question proposed: Think of all the governments in the world today. Does at least one of them have a real right to be obeyed, so that people there have a moral duty to follow its laws just because they are laws?
  - Answers now: Yes, for at least one government, even without personal consent / Only those who personally agreed to obey have that duty / No existing government creates such a duty, though individual promises may bind / Another view
  - Answers proposed: Yes, even for people who never agreed to be governed by it / Only for people who personally agreed to obey it / No government today has that right, though a personal promise can still bind someone / Another view
  - Why: "Governments that actually exist today" and "standing moral claim to obedience" keep both of the owner's complaints. The stem is now yes or no, but the answers are not.
- `PH-02/D07/values-conflict` (leading)
  - Question now: An aid program could verify applicants’ needs more thoroughly to treat them fairly, but that would require them to disclose more personal information. Freedom, fairness and security can genuinely conflict even when each is properly understood.
  - Question proposed: Freedom, fairness and security can conflict even when each is properly understood.
  - Help now: none
  - Help proposed: Disagree if you think these values always fit together once they are understood correctly.
  - Why: It gives an example of two values conflicting, then asks whether values can conflict. The help line that explained "disagree" is gone.
- `PH-07/Common/2` (answers no longer fit)
  - Question now: When a future generation enters public school in the United States, should it inherit the same basic system for organizing public education?
  - Question proposed: In the long run, what should happen to public schools as an institution in the United States?
  - Help now: Consider the way schools are organized and the role they play in their communities.
  - Help proposed: Think of how public schools are organized and the part they play in community life.
  - Why: "Should it inherit the same basic system?" asks for yes or no. The answers are keep, reform, replace.
- `BE-02/Repair/EqualNeed` (changes the question)
  - Question now: I have enough room to store belongings for one person while their apartment is repaired. My sibling and a stranger need the space for the same length of time and have no other options. How should the family tie affect my choice?
  - Question proposed: If a sibling and a stranger have equally urgent needs and you can help only one, what should you do?
  - Why: "Equally urgent needs" became storage space for belongings. A hard choice is now a small favor.
- `EC-20/Common/1` (leading)
  - Question now: When businesses decide what to do with higher earnings, owners and workers may have different priorities about pay, profits or working conditions. Under the current system, how well do their interests fit together?
  - Question proposed: Under the current economic system, how well do the interests of business owners and employees fit together?
  - Help now: none
  - Help proposed: Consider interests such as pay, profits and working conditions.
  - Why: The new first sentence says owners and workers "may have different priorities". Whether they do is the question.
- `EN-03/Common/2` (weaker claim)
  - Question now: A forest can be valuable in its own right as a functioning ecosystem, apart from any benefits it provides to people or individual animals.
  - Question proposed: A forest has moral value of its own as a living system, apart from any benefit to people or individual animals.
  - Why: "Has moral value" became "can be valuable". Almost anyone can agree with "can".
- `EN-03/Repair/species-standing` (weaker claim)
  - Question now: A rare cave species provides no benefit to people or individual animals. Its continued existence can still matter morally in its own right.
  - Question proposed: A rare cave species brings no benefit to people or individual animals. It still has moral value in its own right.
  - Why: "Has moral value" became "can still matter morally".
- `C4b.a/Cases/1` (answers no longer fit)
  - Question now: A city barred members of one racial group from its job training program decades ago. It has now set up a compensation fund. Who should qualify?
  - Question proposed: A city barred members of one racial group from its job training program decades ago. How should it decide who qualifies for compensation today?
  - Why: The city "has now set up a compensation fund", but "Offer no compensation" is still an answer.
- `C4b.a/Cases/2` (answers no longer fit)
  - Question now: A public housing authority is compensating people for past racial exclusion from city housing. What should someone have to show to qualify?
  - Question proposed: A city barred members of one racial group from its public housing decades ago. How should it decide who qualifies for compensation today?
  - Why: "What should someone have to show to qualify?" cannot be answered by "Offer no compensation".
- `O5.d/Explore/1` (weaker claim)
  - Question now: A judge can include a return-to-work program in the sentence of someone already unlikely to reoffend. Helping that person rejoin the community is itself a good reason to include the program.
  - Question proposed: Helping offenders rejoin the community should be a goal of sentencing in its own right.
  - Help now: none
  - Help proposed: Rejoining the community can involve treatment, training, work and housing. “In its own right” means even if it did not reduce crime.
  - Why: "A goal of sentencing in its own right" became "a good reason to include the program".
- `O5.d/Repair/prevention` (weaker claim)
  - Question now: A sentencing option is expected to reduce future crime. Preventing those crimes is itself a valid reason to consider the option.
  - Question proposed: Preventing future crime is itself a valid purpose of sentencing.
  - Help now: none
  - Help proposed: Sentences might do this by discouraging crime or by keeping offenders confined.
  - Why: "A valid purpose" became "a valid reason to consider the option".
- `BE-04/Clarify/1` (narrower claim)
  - Question now: A town abroad has safe streets, clean water and schools. If we can help it open a public library that residents want, we have a moral obligation to do so.
  - Question proposed: People in another country already have the necessities of life. We still have a moral duty to help improve their living conditions.
  - Why: Opening a library that residents want is a much smaller claim than improving living conditions.
- `S1.f/Explore/1/Duty` (leading)
  - Question now: If private schools can teach math however they choose, government is failing in its duty to set a minimum teaching standard.
  - Question proposed: Setting a minimum standard for math instruction in private schools should be a government duty.
  - Why: "Government is failing in its duty" assumes the duty it asks about.
- `S1.f/Explore/2/Duty` (leading)
  - Question now: A government that lets workers with private retirement savings opt out of public pension payments is failing in its duty to require contributions.
  - Question proposed: The government should have a duty to require public pension contributions even from workers with private retirement savings.
  - Why: Same.
- `S1.d.labor/Common/1/Detail` (leading and hard to read)
  - Question now: Officials would be neglecting their duty if they left two days of flood relief work voluntary for physically able adults during a severe flood.
  - Question proposed: During a severe flood, government should have a duty to order physically able adults to do two days of emergency relief work.
  - Why: "Officials would be neglecting their duty if they left … voluntary" assumes the duty and turns the question round.
- `EC-16/Common/2/Duty` (changes the question)
  - Question now: Even when other taxes bring in enough revenue, the federal government should be required to collect an annual tax on each person’s net wealth above $10 million.
  - Question proposed: The federal government should be required to collect an annual tax on the share of a person’s net wealth over $10 million.
  - Why: Adds "even when other taxes bring in enough revenue". Some people want the duty only when money is short.
- `EC-16/Clarify/1/Duty` (changes the question)
  - Question now: Even where other taxes already fund public services, government should be required to tax the rental value of land alone, excluding buildings and improvements.
  - Question proposed: Government should be required to tax the rental value of land alone, excluding buildings and improvements.
  - Why: Same added condition.
- `P9b` (half a mirror)
  - Question now: A city factory shuts down. Its former employees qualify for the same federal cash benefit as unemployed workers elsewhere. Those able to work should have to show they are looking for a job to keep receiving it.
  - Question proposed: A mill closes in a large city where there are many other employers. The people it laid off qualify for a federal unemployment cash benefit. To keep receiving it, workers who can work should have to look for a job.
  - Why: P9a now says why place matters: few other employers. That is a real improvement. P9b needs the matching line, and "show they are looking" is a different demand.
- `S5b.a/D07g/party` (still abstract)
  - Question now: A governing party controls the legislature. Institutions outside that party should nevertheless have the power to enforce legal limits on the party itself.
  - Question proposed: The governing party controls the legislature. A body outside the party, such as a court or an election commission, should still be able to make the party obey the law.
  - Why: "Institutions outside that party" still names no one.
- `W1.a/D07/veto-principle` (harder than before)
  - Question now: Even when the United States agreed on joining an international organization to follow rules it makes, it should remain free to reject a rule the organization adopts.
  - Question proposed: The United States joined an international organization and agreed to follow its rules. It should still be free to reject a rule the organization makes.
  - Why: Two ideas in one tangled sentence.
- `BE-09/Common/2/Preference` (hardest stem in the bank)
  - Question now: Among otherwise comparable applicants for permanent residence, I would give priority to someone who already knows the American customs they would encounter in everyday life.
  - Question proposed: Two people apply for permanent residence and are alike in other ways. I would give priority to the one who already knows American customs.
  - Why: Reading grade 18.
- `EN-07.N/Explore/1` (lost its point)
  - Question now: Developing manufacturing methods that produce the same goods with less environmental damage should be a priority.
  - Question proposed: Developing cleaner ways to make goods should be a priority for reducing harm to the environment.
  - Why: "Should be a priority" no longer says for what.
- `EC-02/Common/1` (lost a definition)
  - Help now: Choose every party whose consent should be necessary for a major decision to go ahead.
  - Help proposed: Major decisions include moving a factory or changing who runs the company. Choose every party whose consent should be required.
  - Why: The new help line no longer says what a "major decision" is.
- `EN-09/D08/habitat` (one leftover word)
  - Question now: Building resorts on an island would modestly raise average living standards. It would also permanently destroy the only habitat of a native lizard. No basic human need is at stake. Should the expansion go ahead?
  - Question proposed: A company wants to build resorts on an island. They would raise average living standards a little. They would also permanently destroy the only habitat of a native lizard. No one’s basic needs are at stake. Should the resorts be built?
  - Why: The resorts are a good fix. The question still ends "Should the expansion go ahead?"

### Questions the 338 left alone, and vague subjects

- `SO-08/D08/authority`
  - Now: Two sentences are proportionate to the same offense and equally effective at preventing crime. Should courts normally choose the harsher one to express respect for legal authority?
  - Proposed: A judge can choose between two sentences for the same crime. Both are fair for what was done, and both would prevent future crime equally well. One is harsher. Should the judge usually choose the harsher one, to show that the law must be respected?
  - Answers: Yes, as a general rule / Only for some crimes / No
  - Owner flag. Kept general. A named crime would narrow it.
- `EC-02/D08b/title` **(check first)**
  - Now: In the economy you ultimately want, suppose the workers make day-to-day decisions at a factory regardless of who owns it. Who should normally hold legal title to its equipment?
  - Proposed: In your ideal economy, suppose the workers at a factory run it from day to day. Who should own the machines and equipment? The owner can sell them or decide who uses them.
  - Answers: The workers together / A union for the whole industry / The wider community, which lets the workers use them / Government / Outside investors / No one / Another arrangement / It depends on the factory / I don’t think workers should run factories, even by choice
  - Owner flag. Says what ownership decides. "Legal title" became "own"; confirm.
- `EC-10/D07g/priority`
  - Now: If the two goals conflict, I would give people more chances to get ahead even if that meant doing less to narrow income gaps.
  - Proposed: Suppose giving people more chances to get ahead meant doing less to narrow income gaps. I would still choose more chances to get ahead.
  - The two goals are named before they conflict.
- `G4a.a/D07e/authority` **(check first)**
  - Now: In at least one policy area, specialists should have the final say on the goals themselves because of their expertise.
  - Proposed: In at least one policy area, such as health or the environment, specialists should have the final say on what the country is trying to achieve, because of their expertise.
  - "The goals themselves" is now spelled out. The examples may pull some people toward agreeing. This slot moves Technocracy in 10 of 10 test sets.
- `S5b.e/Clarify/1`
  - Now: Temporary emergency powers should expire automatically at the end of thirty days unless an authorized extension has taken effect.
  - Proposed: Emergency powers should end on their own after thirty days unless someone with the authority to extend them has done so.
  - Plainer words.
- `CU-10/Common/1` **(check first)**
  - Now: People who occupy privileged positions in society have a special moral obligation to assist those living in poverty.
  - Proposed: People with more wealth, power or status than others have a special moral duty to help people living in poverty.
  - Defines "privileged positions". Confirm the definition.
- `CU-03/Common/1/Care`
  - Now: Two adults who care for each other on a lasting basis should be able to register for the same legal protections as spouses even if they are not a couple.
  - Proposed: Two adults have cared for each other for years but are not a couple. They should be able to register for the same legal protections as spouses.
  - Short sentences.
- `BE-03/Clarify/1`
  - Now: Protecting the interests of fellow citizens can justify deliberately harming innocent people in other countries.
  - Proposed: It can be right to harm innocent people in other countries on purpose if that protects the interests of our own citizens.
  - Same claim.
- `EC-24/Clarify/1`
  - Now: During a transition to a different economic system, I would accept a government that exercises power specifically on behalf of workers as a group.
  - Proposed: While the country is moving to a different economic system, I would accept a government that uses its power on behalf of workers as a group.
  - Plainer words.
- `EN-09/D08/prosperity`
  - Now: Raising material living standards should remain a major goal in poorer countries, even if wealthy countries have enough already.
  - Proposed: Raising living standards should stay a major goal in poorer countries, even if wealthy countries already have enough.
  - Plainer words.
- `BE-04/Common/2`
  - Now: We have an obligation to help correct unjust treatment of people in other countries even when their basic needs are already met.
  - Proposed: People in another country have what they need to live, but they are being treated unjustly. We have a duty to help correct that treatment.
  - Short sentences.
- `W2b.c/P87/purposes`
  - Now: Even when military action is likely to succeed and peaceful alternatives have failed, how broadly should the United States use force abroad?
  - Proposed: Suppose peaceful options have failed and military action would probably succeed. For what purposes should the United States use force abroad?
  - Answers: None / Only defense against an attack / Only a few exceptional purposes, which could include protecting civilians / A wide range of important foreign policy goals / Another view
  - "How broadly" became "for what purposes".
- `W2b.c/D07e/threshold`
  - Now: Military action abroad should require an exceptionally strong justification.
  - Proposed: The United States should use military force abroad only when the reasons for it are exceptionally strong.
  - Names the actor.
- `EC-01/D08b/majority`
  - Now: In the United States today, what share of businesses should be controlled by private investors or individual working owners, counted together?
  - Proposed: In the United States today, what share of businesses should be controlled by private investors or by owners who work in them? Count both groups together.
  - Short sentences.
- `G6.c/D07e/will`
  - Now: Government should carry out the common will of ordinary people, even when organized interests disagree.
  - Proposed: Government should carry out what ordinary people want in common, even when organized interest groups disagree.
  - "Common will" in plain words.
- `G6.b/D07e/movement`
  - Now: One political movement should have special authority to speak for the entire nation.
  - Proposed: One political movement should have a special right to speak for the whole nation.
  - Plainer words.
- `S1.e/Common/2`
  - Now: A legal right gives a person little freedom if they have no real chance to use it.
  - Proposed: A legal right does little for a person’s freedom if that person has no real chance to use it.
  - Plainer words.
- `EC-04/Clarify/1`
  - Now: Simply lending money entitles the lender to interest, even when repayment is guaranteed.
  - Proposed: Lending money is reason enough to be paid interest, even when the lender is certain to be repaid.
  - Plainer words.
- `BE-15/D07e/rights`
  - Now: Individual rights should limit what a country can do to preserve its national identity.
  - Proposed: A country may want to preserve its national identity. Individual rights should limit what it can do to achieve that.
  - Short sentences.
- `EN-04/Clarify/1`
  - Now: A development would permanently fill a wetland. What is the least serious human need that could justify the loss?
  - Proposed: A construction project would permanently fill in a wetland. What is the least serious human need that could justify the loss?
  - "A development" can be read as an event or a policy.
- `EN-01/Clarify/1`
  - Now: If a development would cause a species to go extinct, preventing the extinction should take priority whatever economic gain the project offers.
  - Proposed: Suppose a construction project would make a species die out. Saving the species should come first, however much money the project would bring in.
  - Same reason.
- `S3.c/Common/1`
  - Now: When should public officials be allowed to depart from the published rules governing their decisions?
  - Proposed: Public officials, such as those who decide on building permits, work by published rules. When should they be allowed to depart from those rules?
  - Says which officials and which rules.
- `CU-09/D07b/subsidiarity`
  - Now: Government should leave a task to families, local groups or charities when they can do it well.
  - Proposed: Some tasks, such as running a food bank, can be done well by families, local groups or charities. Government should leave those tasks to them.
  - "A task" now has an example.
- `S2.a/D07e/regeneration` **(check first)**
  - Now: Restoring the nation to greatness should take priority over allowing political dissent.
  - Proposed: Restoring the nation to greatness should take priority over letting people speak out against the government.
  - "Political dissent" in plain words.
- `BE-06/D07k/own-nation`
  - Now: Whatever independence rights other nations should have, the nation I identify with should govern itself in its own independent state.
  - Proposed: Think of the nation or people you most feel part of. It should govern itself in its own independent country, whatever is decided for other nations.
  - Says which nation the reader should have in mind.

Help lines:

- `EC-01/Common/1`: An outside investor owns a share of a business without working there. If you like the economy much as it is now, answer for that.
- `S1.c/Common/1`: Think of laws that people must follow even if they disagree. For example, a court can order someone to repay a debt. If you like things much as they are now, answer for that.

## D. New questions, as they would appear

### Approved

**`NEW/repair-neighborhood`**. Measures: Who is owed repair: victims, heirs or the whole group.

> In 1958 a city tore down a Black neighborhood for a highway. It paid the owners about half what it paid white owners nearby. Most of those owners have since died.
>
> **Who should the city pay today?**
>
> ○ No one  
> ○ Only the owners who are still alive  
> ○ Those owners, and the children of owners who have died  
> ○ All Black residents of the city today  
> ○ Anyone who was underpaid, whatever their race  
> ○ Something else  

**`NEW/flood-town`**. Measures: Nature against homes when money is fixed.

> A river town floods every few years. The state can pay for one plan.
>
> **Each plan costs about the same. Which should it pay for?**
>
> ○ A higher flood wall. Every house is protected, and the wetland downstream dries out  
> ○ Restoring the wetland. Floods get smaller, and about fifty houses stay at risk  
> ○ Buying the fifty houses and letting that land flood. The owners have to move  
> ○ None of these  

**`NEW/home-buyers`**. Measures: Limits on large private owners in a live case.

> Investment firms are buying hundreds of family homes in a city to rent them out.
>
> **What should the city do?**
>
> ○ Nothing  
> ○ Tax homes owned by large investors more heavily  
> ○ Limit how many homes one firm may own  
> ○ Ban large firms from buying family homes  
> ○ Something else  

**`NEW/last-store`**. Measures: Small producers against lower prices, as a public decision.

> A town’s last hardware store will close if a large chain opens outside town. The chain would charge less.
>
> **What should the town do?**
>
> ○ Let the chain open  
> ○ Let it open, and give the local store a tax break  
> ○ Let it open only if its store is smaller  
> ○ Refuse permission  
> ○ Something else  

**`NEW/face-cameras`**. Measures: Security against privacy in public places.

> A city could put up cameras that recognize faces. They would alert police when someone wanted for a crime walks by. They would also record everyone else.
>
> **Should the city use them?**
>
> ○ Yes  
> ○ Yes, if recordings of everyone else are erased within a day  
> ○ Only while police are looking for someone dangerous  
> ○ No  

**`NEW/loan-program`**. Measures: What people are owed when a machine decides.

> A bank uses a computer program to decide who gets a loan. It turned a woman down, and the bank cannot explain why.
>
> **What should the law give her a right to?**
>
> ○ Nothing more  
> ○ To be told that a computer decided  
> ○ To have a person look at her case again  
> ○ To a reason she can check. Without one, the bank may not use the program  
> ○ Something else  

**`NEW/top-tax`**. Measures: How steep income tax should be.

> A surgeon earns $2 million this year. Think only about the second million.
>
> **About how much of it should go to federal income tax?**
>
> ○ None  
> ○ A quarter  
> ○ A third  
> ○ Half  
> ○ Three quarters or more  

**`NEW/ally-starts-war`**. Measures: Whether duty to an ally depends on who started it.

> A treaty ally starts a war with its neighbor against US advice. It is now losing.
>
> **What is the most the United States should do?**
>
> ○ Send troops  
> ○ Send weapons, but no troops  
> ○ Help arrange peace talks, and nothing more  
> ○ Nothing  
> ○ End the treaty  

### With the gate

**`NEW/transition-tax`**. Measures: Steep tax as a transitional tool.

> You said the economic system should be replaced. That could take years.
>
> **While the change is under way, how should the highest incomes be taxed?**
>
> ○ Much more heavily than now  
> ○ Somewhat more heavily than now  
> ○ About the same as now  
> ○ Less than now  
> ○ Not taxed. Limit high incomes directly instead  

**`NEW/after-tax`**. Measures: Whether the tax outlives the transition.

> Now think of the time after the change is finished.
>
> **What should happen to income tax?**
>
> ○ Keep it, with much higher rates on high incomes  
> ○ Keep it, with the same rate for everyone  
> ○ End it, because incomes would be close to equal  
> ○ End it, because public businesses would pay for everything  
> ○ Something else  

### Drafts, not yet seen by the owner

**`NEW/university-places`**. Measures: Race or income as the basis for help.

> A selective state university admits few students from poor neighborhoods and few Black students. It wants to change both.
>
> **What should the law allow it to do?**
>
> ○ Admit by grades and test scores alone  
> ○ Give extra weight to students from poor families, without looking at race  
> ○ Give extra weight by race as well as by income  
> ○ Admit the top students from every high school in the state  
> ○ Something else  

**`NEW/econ-methods`**

> The workers at a profitable warehouse want a union. The company will not bargain with them, and the law gives them little help.
>
> **What would you most want to happen next?**
>
> ○ Leave it to the company and the workers  
> ○ Pass a law that makes the company bargain  
> ○ The workers strike until the company bargains  
> ○ Customers and other companies stop doing business with it  
> ○ The workers leave and start a business they own together  
> ○ The workers take over the warehouse and run it themselves  
> ○ Something else  

**`NEW/profit`**

> A family-owned grocery chain has had its best year ever. Bills, wages and taxes are paid, and $10 million is left.
>
> **What would you most want the owners to do with it?**
>
> ○ Keep it  
> ○ Pay a bonus to everyone who works there  
> ○ Cut prices for customers  
> ○ Put it back into the business, such as new stores  
> ○ Give it to the towns where the stores are  
> ○ Split it, with no one use getting most of it  
> ○ Something else  

**`NEW/property-reasons`**. Measures: What makes something yours: a deed, or use and work.

> A farmer has left a field unused for twenty years. A neighbor has grown food on part of it all that time without asking.
>
> **Who should have the right to that part of the field now?**
>
> ○ The farmer, with nothing owed to the neighbor  
> ○ The farmer, who should pay the neighbor for improving it  
> ○ The neighbor, who should pay the farmer for it  
> ○ The neighbor, with nothing owed to the farmer  
> ○ Something else  

**`NEW/firm-approval-cases`**. Measures: Who can stop monitoring at work.

> A company wants to put software on workers' computers that records what they type and when they step away.
>
> **Who should be able to stop it?**
>
> ○ No one  
> ○ Each worker, by refusing for themselves  
> ○ The workers as a group, by a vote or through a union  
> ○ The government, by banning it  
> ○ Something else  

**`NEW/hearing-loss`**. Measures: Protecting adults from their own choices.

> **A state is deciding whether adults must wear a helmet on a motorcycle. What should it do?**
>
> ○ Require helmets for everyone  
> ○ Require them only for riders without insurance to cover a serious injury  
> ○ Advise wearing one, but leave it to the rider  
> ○ Stay out of it completely  

**`NEW/repaid-crime`**

> **Police learn that a 75-year-old man killed someone in a robbery when he was 25. He has lived a decent life since and is no danger to anyone. What should happen?**
>
> ○ The same sentence he would have had then  
> ○ A shorter sentence  
> ○ A trial to establish the truth, but no prison  
> ○ Nothing, after fifty years  

**`NEW/road-tax`**. Measures: How much the public owes a few people in a costly place.

> **A remote village of 40 people needs its only bridge rebuilt. It would cost the county $50,000 for each resident. What should the county do?**
>
> ○ Rebuild it  
> ○ Rebuild it only if the villagers pay a large share  
> ○ Offer the residents money to move instead  
> ○ Nothing  

**`NEW/P9`**

> **Two people get the same unemployment benefit. One turns down a job that pays half what she used to earn. The other turns down a job two hours from home. Who should lose the benefit?**
>
> ○ Both  
> ○ Only the one who turned down lower pay  
> ○ Only the one who turned down the long trip  
> ○ Neither  

**`NEW/value-conflict`**. Measures: Tracking in an emergency that is not a crime.

> **During a deadly outbreak, a city can track the phones of people who test positive. It would save lives, and the city would know everywhere they go. What should it do?**
>
> ○ Track everyone who tests positive  
> ○ Track only people who agree to it  
> ○ Track no one  

**`NEW/treaty-votes`**

> An international court wants to try an American soldier for a war crime. The United States has looked into it and decided not to charge him.
>
> **What should the US government do?**
>
> ○ Hand him over  
> ○ Open the case again at home  
> ○ Refuse, and do nothing more  
> ○ Refuse, and punish the court with sanctions  

**`NEW/protest-viewpoint`**

> **A group wants to camp in a city park for a month as a protest. Camping there is against the rules for everyone. What should the city do?**
>
> ○ Apply the rule and remove the tents  
> ○ Let them stay a few days, then remove the tents  
> ○ Let them stay as long as they are peaceful  

**`NEW/freedom-default`**. Measures: When the state may set standards for a job.

> **A woman wants to braid hair for a living. Her state says she needs a license that takes 1,000 hours of classes. What should the state do?**
>
> ○ Keep the rule  
> ○ Require a short safety course instead  
> ○ Require nothing, but let customers see who has trained  
> ○ Require nothing at all  

**`NEW/equal-claim-land`**. Measures: Who owns the value of natural resources.

> **Oil is found under a ranch. Who should get most of the money from it?**
>
> ○ The rancher who owns the land  
> ○ The company that found it and drills  
> ○ Everyone in the state, in equal payments  
> ○ The federal government, to spend  
> ○ No one  

**`NEW/national-culture`**

> **A city has a statue of a founder who owned slaves. Many residents want it gone; many others want it kept. What should the city do?**
>
> ○ Keep it as it is  
> ○ Keep it and add a sign that tells the whole story  
> ○ Move it to a museum  
> ○ Take it down  

**`NEW/direct-votes`**

> **Voters in a state pass a law by public vote. A year later the legislature thinks the law is a mistake. What should it be able to do?**
>
> ○ Nothing. Only another public vote can change it  
> ○ Change it with a much larger majority than usual  
> ○ Change it like any other law  

**`NEW/wild-land`**

> **Wolves have returned to a ranching area and are killing calves. What should the state do?**
>
> ○ Let ranchers shoot wolves that attack  
> ○ Pay ranchers for lost calves and protect the wolves  
> ○ Move the wolves somewhere else  
> ○ Protect the wolves and leave ranchers to cope  

**`NEW/police-order`**

> **Shoplifting has become common in one neighborhood. The city can pay for only one thing more. What should it be?**
>
> ○ Arrest and charge everyone caught, even for small amounts  
> ○ More officers on the street  
> ○ A program for first-time offenders instead of court  
> ○ Jobs and youth programs  

**`NEW/lawful-protest`**

> **Teachers in a state where public workers may not strike walk out for a week over low pay. What should happen to them?**
>
> ○ Nothing  
> ○ They should lose a week's pay  
> ○ They should be fined  
> ○ They should be fired  

**`NEW/women-authority`**

> **A religious community lets only men hold positions of authority. Its members joined by choice and can leave. What should the law do?**
>
> ○ Nothing  
> ○ Nothing, but end its tax breaks  
> ○ Require it to open those positions to women  

**`NEW/nation-belonging`**. Measures: Birth or upbringing as the basis of belonging.

> A woman came to the United States at age two and grew up here, but never became a citizen. Her cousin was born here, left as a baby and has never come back.
>
> **Who is more American?**
>
> ○ The woman who grew up here  
> ○ The cousin who was born here  
> ○ Both equally  
> ○ Neither  

**`NEW/nature-reasons`**. Measures: Clean energy against untouched land, a split inside green politics.

> A company plans large solar farms on open desert. They would cut a lot of pollution. The desert is mostly untouched and is home to a rare tortoise.
>
> **What should the government do?**
>
> ○ Allow the solar farms  
> ○ Allow them only on land that is already damaged, even if that means fewer  
> ○ Refuse them and keep the desert as it is  
> ○ Leave it to whoever owns the land  
> ○ Something else  

## E. Module leads

- Leaders: who holds which powers
- Protest: what a city may do
- The system of government: keep or replace
- Repairing past racial exclusion
- Investment: who decides where money goes
- Monopolies: mergers and breakups
- Police: searches, messages and arrests
- Marriage and children: the law's part
- Taxes: which ones, and who pays more
- Animals, species and moral worth
- Language, religion and national culture
- Freedom: what it takes to be free
- Force abroad: stopping mass killing
- Immigration: how many people
- Pollution: fees and lawsuits
- Schools and transit: state or federal
- Religion and making laws
- Social standing and local groups
- Changing the system: which routes
- Land and natural resources
- Public goals: voters, officials or experts
- Risky choices: what the state may stop
- Parents: work and care
- Work: unions and pay agreements
- Punishment: when is it deserved
- Taxes: large fortunes and land
- Freedom: who has to justify a limit
- Citizenship: how people get it
- Emergencies: who may extend special powers
- Protest and force: what is justified
- Helping: here or abroad
- Nature: why care for it
- Business ownership: who should own one
- Women and men: custom and authority
- Four technologies to judge
- States and the federal government
- Force abroad: when to start
- Refugees: what we owe them
- Trade: imports and tariffs
- Sentencing: what else it is for
- Handguns: owning and carrying
- Services: who provides and who pays
- Your body and your labor
- Nations that want to rule themselves
- Right and wrong
- The economic system: keep or replace
- Equal worth and equal rights
- Business ownership: the mix you want
- Public votes on laws
- Abortion and assisted dying
- Work: wages, owners and class
- Environment: causes and priorities
- Courts and the constitution
- Sentences: how severe
- Elections: money, courts and results
- Nature: what you would pay to protect it
- Inequality: what government should aim for
- Defense and nuclear weapons
- Conscience and private morals
- Government: its right to rule
- Your country: loyalty and attachment
- Traditional morals: what government does
- Immigration: what should count
- Reform: how fast and how much
- Big owners: how much is too much
- Women and men: hiring and pay
- Prices and production: who decides
- Public order
- Budgets, recessions and prices
- Limits on a president and a ruling party
- Economic growth: how much is enough
- Helping: family or strangers
- Christian teaching and public life
- Belonging: who is American
- Schools, family and other institutions
- Majority rule and its limits
- Government: how much there should be
- Speech: views many people dislike
- Private property: reasons and limits
- Women and men: closing the gap
- Forests and wild land
- Allies: promises and attacks
- Immigrants who have lived here for years
- Elections: who may compete
- Business: how far government should go
- Victims: making things right
- Poverty: who should help
- Income: what people should receive
- Economic change: how to get there
- Profit: who should share in it
- Obeying the law: when is it a duty
- Sex and gender: records, prisons, sports
- Pollution: limits and other tools
- The country you want in thirty years
- Towns: what should be decided locally
- News, groups and politics after work
- Religion: offices and courts
- Nature against human needs
- Monopolies: other ways to respond
- Ties you did not choose
- Large companies: who runs them
- Tradition: how much weight it gets
- Help for people out of work
- World rules: when we are outvoted
- Living here but born elsewhere
- Force by private people
- Children: when parents disagree
- Ordinary people and those in power
- Government: what it may make people do
- Different customs: newcomers and others
- New technology: how much proof
- Officials: rules, mistakes and appeals
