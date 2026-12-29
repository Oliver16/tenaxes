# Context regrouping and corroboration study

**Decision — hold the candidate.** Keep edition 1 pinned for existing respondents. The proposed evidence rule fails the random-answer and explicit contradiction tests. The production rule also fails two current-catalog random controls. Treat the nine comparisons as experimental until both issues are resolved. Neither panel can be used for tuning or independent validation.

## 1. Candidate bank

Apply the [16 reviewed partitions](../src/lib/v3/context-review.json) to a copy of edition 1, then overwrite only the fields supplied in the [three replacements](context-replacements.json). Preserve stable slot IDs and every untouched question, premise, weight, priority pair and mapping. No changes to respondent burden (314 positions and 48 priority choices). A new bank and scorer version are mandatory before promotion. Never reinterpret historical answers with a new key or question.

The [first review](context-review-first-pass.json) has 15 proposals, including the five-item moral truth grouping (#127, #128, #130, #131, #132). Retain that grouping. #129 is a different issue. Keep #150 and #151 together because they ask about common moral foundations. Partition the judicial set into [197, 199, 201], [200] and [207]. Collapse [72, 75, 322] and [307, 337, 351, 352]. Decisions were based on meaning before checking eligibility. The reviewed map affects 47 slots. The current publication guard blocks three regroupings. Do not manufacture contexts to clear it.

| Variant | Distinct contexts | Eligible topics | Eligible commitments |
|---|---:|---:|---:|
| Edition 1, current rule | 255 | 31 | 32 |
| First review, current rule | 245 | 29 | 31 |
| Corrected groups only, current rule | 243 | 28 | 31 |
| Corrected groups only, proposed rule | 243 | 29 | 25 |
| Three replacements with a single shared opposition case, proposed rule | 245 | 30 | 25 |
| Three replacements with distinct cases, current rule | 246 | 29 | 31 |
| Three replacements with distinct cases, proposed rule | 246 | 31 | 26 |

Eligibility here uses complete, fully aligned synthetic responses and retains five existing withholds. It is an upper bound. The immigration commitment was already withheld. The bargaining merger removes support for the specific union claim while leaving the parent workplace commitment structurally eligible.

## 2. Three in-place rewrites

### #235 · Transit consultation after a referendum · key +1

A group that lost a vote on a bus route should still qualify for a public-interest seat on the city’s transit advisory panel.

*Premise.* The group represents affected riders, accepts the result and meets the same requirements as groups that backed the winning route. The panel advises on implementation and cannot overturn the vote.

### #348 · Official classification of opposition to a school merger · key −1

Because voters approved a school merger, the district should classify objections from the losing campaign as private concerns only.

*Premise.* The campaign accepts the result and lawfully raises concerns about longer journeys for pupils. The district records both public and private concerns and gives both the same hearing time.

### #210 · Extending future legislative terms · key +1

Changing the constitution to lengthen future legislators’ terms should require at least 60% of the public vote.

*Premise.* The change would apply only to future elections. In a fair referendum, 54% voted for it. The alternative is to adopt the change by simple majority.

All three are applied questions. Both original opposition slots were negative. Flip #235 explicitly, leaving three positive and one negative in that topic and 158 positive versus 156 negative questions in the bank. #226 and #347 still share one abstract context. The two new applications are different decisions. A literal mirrored consultation would give two total contexts and could never establish opposition under the proposed rule. Even with separate cases, a skip on the lone negative key withholds support. Test whether #235 measures procedural access and #210 a preference for a particular term length before promotion.

## 3. Evidence experiment

Retain existing equal weights for the study. For general weights use the current z = key × response / 2 and numeric-only weighted means. Neutral counts, skips and uncertainty do not. Require 70% numeric coverage and three distinct answered contexts overall with both wording keys represented. Require absolute mean ≥ 0.15. For direction d = sign(mean), require d × mean per key ≥ 0 on each side. A subtopic at least 0.15 in the opposite direction with two observed contexts blocks a pooled commitment. Keep all current withholding flags. A sensitivity check tolerates opposite wording means strictly below 0.15 in magnitude.

No deployed yes-saying cutoff was found. The experiment withholds a sheet if at least 90% of numeric answers agree or at least 90% disagree. This exploratory threshold flags one Codex respondent, no Claude respondents and no uniform random sheets. Straight-line controls also fail without this screen. It does not detect local or moderate yes-saying.

### Hard controls

100,000 identical seeded draws per condition, independent uniform raw answers from −2 to +2. Seed 20261229. Count every fully qualified comparison before top-three selection. The historical 15 proxies differ from today's nine comparisons. See [per-pattern counts](context-gate-results.json).

| Rule | Any current comparison | Largest current comparison | Current above 2% | Largest of 15 historical proxies |
|---|---:|---:|---:|---:|
| Production | 13.168% | 2.590% | 2 | 1.666% |
| Candidate | 30.842% | 6.478% | 7 | 5.893% |
| Candidate tolerating small opposite means | 34.664% | 6.879% | 7 | 6.745% |

The production exceptions are Workplace Democracy and Private Ownership and Free Expression. Under the candidate, Workplace Democracy and Intrinsic Habitat Conservation are structurally impossible. Every remaining comparison exceeds 2%. The six lost commitments cover fiscal financing, trade, adoption of innovation, intrinsic value of nature, armed deterrence and collective defense. These have only two unique situations even with complete responses.

All uniform sheets produced zero calls. All 100 whole-term reversal or opposed-key checks passed, as did 47 narrower-topic veto probes. A direct counterexample remains. Set the two defining topics for Democratic Technical Delegation fully in the required directions, other responses neutral, then strongly agree with both #345 and #346. They grant incompatible final authority over the same decision. Both rules still qualify the pattern. Require curated conflict checks for genuinely mutually exclusive pairs before promoting a hard match. Do not treat every shared context as a logical contradiction.

### Two exposed fictional panels

The historical research scorer counted five groupings now withheld. It reproduces Claude's 153 correct, one wrong and 56 missed out of 210 agreed directions, and 854 changes out of 2,836 one-answer omissions. Codex recovered 110 of 233. Under the live withholds these become 133 and 92. Reviewer consensus differs across panels. Claude used two reviewers and Codex one.

The fair comparison below masks all three rewritten slots on both sides. No responses were transferred to edited questions. We also enumerated the 216 combinations of numeric or missing answers across these slots per person to bound sensitivity. The ranges are in the results file. New answers require independent authorship.

| Panel | Rule | Correct | Wrong | Withheld | Calls on reviewer-mixed cases | Changed after one omission |
|---|---|---:|---:|---:|---:|---:|
| Claude | Current | 132 | 1 | 77 | 10/44 | 791/2,369 |
| Claude | Candidate | 129 | 0 | 81 | 14/44 | 368/2,873 |
| Codex | Current | 89 | 0 | 144 | 7/36 | 673/2,030 |
| Codex | Candidate | 91 | 3 | 139 | 11/36 | 235/2,388 |

Each omission removes one numeric answer within an asserted commitment. Across the same 263 Claude calls asserted in the same direction by both methods, changes fall from 461/2,039 (22.6%) to 193/2,039 (9.5%). None reverse direction. These are losses of support, not shares of people. The candidate improves stability but does not recover more expected Claude directions.

### Answer quality

Use Claude as the primary sanity check and Codex as a response-bias stress test. On the same 19 opposite-worded pairs, 41/331 Codex pairs with two directional answers pointed the same raw way (40 double agreements). Claude had 0/257. Among profiles with at least 220 numeric answers, the counts are 38/324 and 0/239. These are inconsistency flags, not proof each pair is logically exclusive. Agreement among numeric responses ranged from 60.5% to 94.8% on Codex and 34.6% to 56.1% on Claude. Preserve every fixture and reviewer label. Do not average panels, correct individual responses, or use them as a new holdout.

## Release conditions

Keep the changes isolated. Separate provisional directional readings from corroborated matches. Test a revised match gate on synthetic controls before collecting an untouched panel. Require no straight-line or mutually exclusive matches, no single comparison above 2% under the predefined random control and no silently unreachable definitions. Check actual-response quality, missingness, contradictions and omission stability on the first 200–300 new-version completions. A convenience sample alone cannot establish validity.

## Reproduction

Run `node --import tsx scripts/study-context-gate.mjs --synthetic-only` to check the synthetic results. For the full diagnostic set `PANEL_ROOT` to the original `docs/blind-panel/v3-fresh` directory including the Claude-independent panel and omit the flag. The script verifies the frozen wording and premises, retains the original primary IDs and compares current scoring with the production implementation. Add `--require-pass` to fail the process on the release gate. The historical proxy definitions come from the frozen panel's analysis/evaluate.py. No private respondent records enter the study.
