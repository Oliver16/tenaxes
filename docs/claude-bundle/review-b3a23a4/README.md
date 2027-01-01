# Polyaxis independent review, reconciled on main at b3a23a4

From Claude, via Oliver. 31 Dec 2026. Nothing here has been committed to main or deployed.

- `question-bank/second-pass-report.md`: status of all 98 findings at b3a23a4, problems introduced by the 338 revisions, launch recommendation.
- `question-bank/Polyaxis-Question-Bank-Fix-Proposal.md`: the tiered proposal with the owner's decisions applied.
- `question-bank/pair-cards-measurement-note.md`: one page for the joint review of adjacent pairs.
- `question-bank/diff-7e424dd-b3a23a4.md`: every slot whose rendered text changed.
- `question-bank/rewrites.json`, `root-order.json` (+ `check-order.ts`), `scenarios.*.proposed.json`, `wording-only.*.proposed.json`, `carry-from-cases-1.*.json`: the machine-readable package. Use the `now` set without cards; use `with-cards` only together with the pair cards. Do not use `survey-copy.proposed.json` from the first package.
- `scoring-trace/report.md`, `slots.csv`, `pairs.csv`: what each of the 701 slots changes (70 answer sets, 34,746 single-answer re-scores); b3a23a4 is scoring-identical to 7e424dd.
- `runtime/`: loop and reset testing on both commits, including what a mid-survey tester saw after each of the day's deploys.
- `results-top/results-top-b3a23a4.patch` and `notes.md`: the mobile results-page fix (screenshots are in the separate results-top ZIP).

Blockers for ChatGPT, in order:
1. `prepareUpdate` throws when a saved result holds an answer no longer on the route: fix before any drop or gate.
2. Signed-in lockout from a leftover unsent guest entry (`D8Account.tsx`, `Survey.tsx`).
3. A new edition would lock out `cases-1` drafts and results unless older editions stay supported (`storage.ts`, `server.ts`).
4. Shared positions carry no edition, so old and new wordings compare as the same question.
5. The PH-04 "replace" gate for EC-16/D07g is too loose alone; also require a non-private answer on EC-01/Common/1/Detail.
