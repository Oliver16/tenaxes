# Module edition measurement audit

The archived scoring trace classified 701 questions at `b3a23a4`. It found 110 with no observed analytical contribution and two that only opened another question. The module edition accounts for all 112.

| Original classification | Module edition treatment |
| --- | --- |
| 104 retained class D questions | Each has an answer-dependent qualitative finding under **How you applied your views**, the relevant band, and related profile topics. |
| 6 retired class D questions | Their screens support new questions. The old IDs and response codes remain available on the two earlier editions. |
| 2 class E questions | Results now describe the preferred severity of punishment after peaceful refusal and the proposed size of a permanent admissions cut. Their follow-up answers distinguish punishment benchmarks and the duration of an admissions halt. |
| 8 approved new scenarios and 2 new duties | Every option has an explicit situational reading. The general political-obligation question remains a separate scorer input. |

The [qualitative rule table](../src/app/d8/application-readings.ts) records each live slot and its interpretation. It distinguishes permission from a positive duty, assigned authority from who benefits, personal choice from public policy, and trade-offs that apply only in the specified case. Checklist readings identify the types of considerations selected. Skipped, unsure and unasked responses do not produce a finding. Neutral responses stay open. The four class D questions that the existing engine reads under particular conditions retain their original scoring behavior.

The six retired slots are `EC-01/D07c/today-investor`, `EC-25/D07c/equal-terms`, `S1.f/Common/2/Duty`, `S1.f/Common/3/Duty`, `S1.f/Clarify/2/Duty` and `EC-16/Common/2/Duty`. The trace found no scorer, band, prompt or gate consumer for any of them. The retained ordinary and imminent-threat searches and the two racial compensation cases still support choices within a topic. The new facial recognition and neighborhood compensation items add scope in different situations.

Seventeen [review prompts](../src/app/d8/application-prompts.ts) link a case with an appropriate principle or another case. For example, the child’s transfusion shows a distinct question of protection alongside the adult autonomy principle, and the eligibility of a treaty ally to receive aid depends on whether it started the war or was attacked. The vocational, procedural and threshold questions can stand on their own when the comparison would conflate different claims. Qualitative readings and prompts leave the public snapshot at 412 single-question positions and the scorer at 82 profile records.

## Scored questions and copy repairs

| Questions | Measurement check |
| --- | --- |
| P2a and P2b | Both keep the legacy wording and codes for congressional limits on emergency spending. The frozen rule reads both into the constitutional-limits family when the associated principle is answered. |
| P6a and P6b | Both keep the legacy wording and codes for final judicial rulings. Each contributes equally to the same constitutional-limits family. |
| P7a and P7b | Both keep the legacy wording and codes for allowing safe political expression. Each still feeds the speech-protection family alongside the principle. |
| `EC-02/D08b/title` | The question remains about legal authority over a worker-run factory’s equipment. The response code `none` retains its meaning of no separate owner. |
| `G4a.a/D07e/authority` | Expertise remains the justification for final authority over policy goals themselves, with health and environment as examples. |
| `CU-10/Common/1` | The wording still names a special moral duty connected with greater wealth, power or status. |
| `S2.a/D07e/regeneration` | The wording covers publicly opposing the government or its policies, preserving political dissent beyond speech alone. |
| `S1.b/Common/1` and `S1.b/P87/duty` | A duly enacted law and the general claim of any current government remain distinct. A duty toward one’s own government or under an abusive government gives context about scope. |
| `EC-16/D07g/transition` and `EC-16/D07g/endpoint` | Frozen codes, 2 bands and the rule `ECON.07.783` retain their meanings. The items appear only after a replacement goal and a specified non-private ownership choice. |

Both halves of each scored pair remain in their original family with their original weight. Showing the scenarios together changes the response context. Differences within a card describe a considered distinction, with no inference about consistency in a separated survey. No real-respondent calibration has been run.

The narrow hard-paternalism finding is visible in the module edition when the frozen scorer records acceptance of intervention for permanent injury and death alongside opposition to a broad welfare justification. It remains a narrow finding. The opposed general claim stays visible in the evidence.

## Verification

The runtime tests exercise the authenticated scorer with historical requests and module requests at order indices 0 and 127, as well as invalid metadata and response codes. Adding qualitative answers or the two new management options leaves the frozen score records identical for the same recognized inputs. Tests verify the two halves of P2, P6 and P7 carry equal weight and reversed presentation order leaves the grade and evidence stable. The result tests cover edition isolation, each approved new answer option, both duty questions, and exclusion of qualitative findings from shared positions.

## Private equipment ownership clarification

On the module edition, EC-02/D08b/title asks about legal ownership when workers already make daily decisions. Private owners can work there (working), own from outside (investors), or be preferred without a condition on employment (private). The workforce as a whole (workers) is a separate choice. Each response retains its own code in the result and the comparison band. The two additional private responses use the existing private-title check for collective ownership in ECON.11 and ECON.12. This provides no additional evidence for investor control or outside ownership on other items.

Prior choices remain unchanged. The expanded menu may change how often respondents choose “Another arrangement” or “It depends”. Historical choices cannot establish which of the added responses someone would have chosen. Do not treat frequency differences as changes in political views.
