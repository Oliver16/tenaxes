# First-pass context review for survey edition 1

Archived. The [revised context study](context-gate-spec.md) supersedes these draft recommendations.

The review covered all 314 active positions, including their premises, wording direction, topic and existing grouping. The 96 priority prompts are outside this gate. This is an editorial review of whether situations plausibly repeat. It is not a test of respondent-level statistical independence.

## Decision rule

Count the underlying judgment. Reverse wording, a different actor label or another expression of the same abstract proposition does not establish a new setting. Keep different decisions apart when the options, constraints or people facing consequences materially differ. Inspect the topic and parent commitment separately. A context can appear once under each key while providing only one context overall. Merging opposite keys may leave both key counts unchanged while affecting the two-context contrary-evidence check.

| Scenario | Distinct groups | Single-question groups | Shared groups | Topics meeting structural gate | Commitments meeting structural gate after withholding |
|---|---:|---:|---:|---:|---:|
| Edition 1 | 255 | 209 | 46 | 31 | 32 |
| All proposals, research only | 245 | 195 | 50 | 29 | 31 |

The 13 proposals that preserve the original minimum leave 246 groups if taken together. None of these changes was applied to published questions. The counts use an artificial response of +2 times the question key on every active item. This isolates context eligibility and does not estimate prevalence or validity. No scoring weights, wording or thresholds change. Missing answers and inconsistent key means can still prevent corroboration.

## Two cases requiring new evidence

- **Lawful opposition (#226, #235, #347, #348).** Both the topic and commitment 34 fall from two contexts per key to one. Add a concrete decision about recognizing an opposition group's standing in a specific public process, with independently authored wording in both directions. Avoid treating a generic election reference as another case.
- **Amendments (#198, #202, #204, #210).** The positive key falls from two contexts to one. The two-vote case supplies a distinct negative-key setting. Add an independent positive-key application of a broader-consent rule. The parent commitment still has election-rule evidence.

## Proposed partitions

Each bracket is one suggested group. The editor shows the original wording, premises, coverage and draft action. Suggestions are withheld automatically if the source content no longer matches the review.

| Questions after regrouping | Reason |
|---|---|
| [2, 302] | The same decision about who directs industrial investment appears from the investor and state perspectives. |
| [106, 325] | Both hold reliability and safety constant and trade manual fallback against cost. Human review of individual decisions (#100) is different. |
| [214, 215] | Both ask who controls technical details after policy has been set. Rate setting and vaccination timing remain separate applications. |
| [226, 235, 347, 348] | All four ask whether lawful opponents of a majority have a legitimate public interest. A generic election adds no policy case or new decision. |
| [160, 162, 167] | All three describe accepting a partial settlement at the expense of a larger reform. Calling the actor a coalition does not create a new setting. |
| [127, 128, 130, 131, 132] | These are variations on a single abstract counterfactual about social approval. Key direction alone does not create another situation. |
| [65] [68] | Access without proof of wrongdoing differs from the timing and mediation required when children are involved. A respondent can support both. |
| [150] [151] | The first decision concerns an employee and a dress code. The second concerns clients facing a service delay. |
| [197, 200, 201] [199, 207] | Separate the abstract limits on a majority from who prevails in a minority-rights dispute. Keep the two versions of that dispute together. |
| [76, 319] | Both compare equally needy citizens and noncitizens for benefits. Residency duration in #77 and #79 is a different criterion. |
| [155, 156, 157] | The same general speed versus risk trade-off occurs without a distinct setting. Keep the police, prison and workplace applications separate. |
| [198, 202, 210] [204] | The generic simple-majority question recurs in #210. Only #204 specifies two separate national votes. |
| [86, 94] | Both ask whether sustained domestic rejection permits leaving a treaty. Early exit is a stronger version of the same decision. |
| [99, 101] | Both discuss harms that cannot be managed after deployment. No specific technology or application distinguishes them. |
| [158, 159] | Both ask whether to keep using entrenched institutions or replace them. The concrete case of a failing agency remains separate. |

## Important boundaries retained

- **#9/#13 and #228/#236.** A temporary steel tariff has specific job and buyer-price stakes. The general import principle remains separate.
- **#22/#26 and #25/#233.** Manageable ongoing debt differs from rising interest costs and a current budget shortfall.
- **#30 and #38.** A credible threat changes the grounds for a search. A shared subject of public searches is insufficient to merge them.
- **#72/#75 and #322.** Labor targets narrow the admissions decision to a worker stream and introduce economic uncertainty. This is a close call worth revisiting with respondent data.
- **#78/#356 and #83/#357.** Whether ancestry determines eligibility and whether it shortens a wait for already qualified residents are different decisions. This is a sensitive distinction since both keys depend on it.
- **#103/#104 and #358/#359.** General technological disruption differs from a city retraining employees for automation at equal cost and safety.
- **#113/#116 and #115/#117.** A general claim about intrinsic value differs from a concrete no-human-benefit conservation case. Keep the habitat and plant examples together conservatively.
- **#141–146.** Six variations on a single abstract source of moral value remain one group.
- **#175–182.** Pending verification repeats, but a certified election, a medical trial, an ethics ruling and the other applications have different consequences and decision makers.
- **#240/#244 and #248/#249.** Entering a treaty and fulfilling it under escalation risk are separate decisions.
- **#307/#337 and #351/#352.** Legal recognition of a chosen union and a transit employer's choice of negotiation process remain separate.

## Reproduction

The full naming inventory is in `src/lib/v3/context-names.json`. The proposal partitions are in `docs/context-review-first-pass.json`. Run `node --import tsx --test src/lib/v3/context-audit.test.mjs` to check inventory coverage, collisions, stale edits, the publication gate and agreement with the scorer.
