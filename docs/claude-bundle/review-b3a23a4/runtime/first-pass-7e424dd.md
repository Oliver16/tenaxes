# Polyaxis survey page: does it loop, reset or lose answers?

Commit tested: `7e424dd0a64501c0000a4b083e2f1382ea2f6c69` (read-only checkout left unchanged). Local and synthetic only. No request went to polyaxis.org, Supabase or Vercel.

## Verdict

**The survey did not loop in any run. The bank makes it look as if it did.** Around question 480 to 520 the respondent is well inside a second pass over topics already covered. It replays earlier scenarios with one or two words changed, in the same order as before.

| Explanation | Finding |
|---|---|
| (a) Runtime defect that re-presents or loses answers | **Not in ordinary use**: 6 of 6 full runs clean. Real defects exist in narrow conditions (D2 to D8). Several do send people to Question 1. |
| (b) Follow-ups opened behind the respondent | **Real, but only after they change an earlier answer** with Back or the review list. Never while answering forwards. |
| (c) Counters jumping | **Real but small.** Going forwards "to go" rose by 4 at most; "Question N" always rose by exactly 1. |
| (d) Content | **Best supported explanation** for the 480 to 520 report. |
| (e) Could not reproduce | No spontaneous loop reproduced. What this tester actually did is unknown, so a reset (D2 to D5) cannot be excluded for them. Ask: *did the label say "Question 1", or did it stay near 500?* |

## The owner's observation: "Question 607 / 608"

**It was (3): neither a mislabel nor necessarily a late edit. These questions belong at the end on his path.**

`bank.ts` lines 107 to 109 has a special rule. If the respondent agrees with `G4a.a/D07e/authority` ("In at least one policy area, specialists should have the final say...", root 476) and did not answer "Specialists" to the parent `G4a.a/Common/1`, the five policy-area questions are added **after every regular question**, before the last three (`BE-01/P87/sustain`, `S1.b/P87/duty`, `W2b.c/P87/purposes`). They sit right after the parent only if the parent was answered "Different groups should decide different policy areas".

His numbers fit exactly. 602 answered + 11 to go = a 613-question path. The five always occupy path length minus 7 to minus 3, which is 606 to 610: health 607, education 608. A synthetic 613-question path in the real UI gave:

| Label | Slot | Counters shown |
|---|---|---|
| Question 603 | EN-09/D08/habitat | **602 answered, 11 to go** |
| Question 606 | G4a.a/Common/1/budget | 605, 8 |
| **Question 607** | G4a.a/Common/1/**health** | 606, 7 |
| **Question 608** | G4a.a/Common/1/**education** | 607, 6 |
| 609, 610 | defense, climate | 608, 5 / 609, 4 |
| 611 to 613 | BE-01/P87/sustain, S1.b/P87/duty, W2b.c/P87/purposes | 610, 3 / 611, 2 / 612, 1 |

Tests of the other explanations (`logs/disrupt-owner.jsonl`):
- **(1) Label is answered count + 1: no.** It is the route position. It merely equals "done + 1" when nothing behind is open.
- **(2) Parent changed late: no, the label would differ.** Changing the parent to "Different groups..." at Question 601 showed `budget` as **Question 197**, then 198 to 201, then back to 606.
- **A late change to the *trigger* (disagree to agree) gives the same 606 to 610 labels.** At Question 601 the page stayed put and "to go" went 8 to 13. So his labels cannot show whether he agreed on first answering (about Question 535) or while reviewing.

Evidence: `screenshots/owner-2-pos603.png`, `-pos607`, `-pos608`, `owner-3-parent-changed-late.png`.

## How the numbers are computed (`Survey.tsx`)

| Shown | Meaning |
|---|---|
| Question N (line 674) | Position in the currently open path, `r.active.indexOf(current) + 1`. Can change for the same question when an earlier branch opens or closes (same question seen as 501, then 496, then 501). |
| N answered (line 661 on) | Answers on the open path, **excluding** Not sure and Skip, which get their own count. Answers in closed branches do not count. |
| N to go (line 705) | Open-path questions without an answer **as currently known**. Unopened follow-ups are not included, so it can rise. |

"Question N" has no "of M". The only warning that the total can grow is inside the optional map (line 726).

## When the respondent is moved to an earlier part

Selection rule: show the cursor; otherwise the first open question. After an answer, go to the next open question **after** it; if there is none, wrap to the first open one anywhere.

| Situation | What it looks like | Notice? |
|---|---|---|
| Change an earlier answer, opening follow-ups | Number drops to just after the edited question (601 to 197), then jumps forward again | **None** |
| Open follow-ups, leave them, carry on | Nothing until the end, then **Question 607 to Question 186** with 5 to go | **None** |
| Reload with such follow-ups open | Opens at 186, not about 500 | **None** |
| "Next open question" button | Goes to the earliest open question | None |
| Another tab or device opened something behind | Same wrap (from reading; not run) | Generic "answers added" notice |
| Back, review list, stale tab, lost draft | See tables below | Varies |

**Most follow-ups one changed answer can open: 6.** `G4a.a/Common/1` set to "More than one group must agree" opened `G4a.a/Clarify/1` beside it and the five area questions at the end (needs the trigger agreed and the previous answer to be "Specialists"). Five open together behind the respondent if it is set to "Different groups...". Next: `G4a.a/D07e/authority` 5 (always near the end), `S3.d/Common/1` 4, then `EC-24/Common/1`, `PH-04/Common/1` and `PH-04/Common/2` at 3. Of 133 questions seen opening anything, 115 open just one (12 random complete paths, every option tried; sampled, not proved for every combination).

Recommended notice: "Your new answer added 5 follow-up questions. We'll bring you back to Question 601 afterwards."

## Full runs through the real UI

| Run | Device | Path | Steps | Saves (all 200) | Largest rise in "to go" | Answered question re-shown unprompted |
|---|---|---|---|---|---|---|
| agree-leaning | phone | 607 | 607 | 584 | +4 | 0 |
| disagree-leaning | desktop | 591 | 591 | 584 | +2 | 0 |
| most follow-ups | desktop | 687 | 687 | 660 | +4 | 0 |
| 60% not sure/skip | phone | 574 | 574 | 568 | +4 | 0 |
| changes mind | desktop | 613 | 644 | 613 | +5 (an edit) | 0 |
| changes mind | phone | 612 | 643 | 615 | +4 | 0 |

- All six submitted. The saved draft matched the path length each time.
- No run returned to the intro or early questions by itself. Every drop in position followed Back or the review list.
- Changing an answer that closed a branch lowered the done count by 1, twice in each mind-changing run. That is intended.
- 360 further simulated forward-only respondents (routing code only): 0 repeats, 0 follow-ups opened behind, lengths 561 to 627, median 604.
- These are answer patterns, not realistic political profiles.

## Walkthrough, Questions 480 to 560 (agree-leaning, phone)

No topic heading is shown, so the respondent gets no sign that a second pass has begun.

**Roots 402 to 546 are the block the owner noticed.** 127 of the 145 have D07 or D08 in their IDs; the other 18 are standalone or paired scenarios such as `T1`, `P6a`, `EN-01/Cases/2`. No root before 402 has either.

| Run | Block occupies |
|---|---|
| agree | 454 to 599 of 607 |
| disagree | 444 to 588 of 591 |
| most follow-ups | 539 to 684 of 687 |
| not sure/skip | 427 to 571 of 574 |
| random | 462 to 607 of 610 |
| flip | 459 to 603 of 606 |

Positions are the route each answer set produces. The first four match the UI runs exactly; the two mind-changing UI runs (random, flip) shift by a few places. The topic order restarts inside the block several times, in ever shorter passes:

| Positions | Batch | Topic ID sequence |
|---|---|---|
| 454-498 | D07b | EC-02 to EC-24, C8, G1, G5, G6, S1, S3, S2, S5, CU-01 to CU-10, BE-05 to BE-14, SO-05, SO-08 |
| 499-514 | D07 | EN-01 to EN-12, PH-02, PH-07, W1, W2a, W2b |
| **515-523** | D07c | **EC-01 again (four questions)**, EC-25, EC-11, EC-04 |
| 524-538 | D07e | C3a, CU-04, G6, W2b, G4a, BE-15, EC-10, EC-06, G5, EC-03, G1, G6, S2 |
| 539-559 | D07g | EC-05, O5, PH-03, S1, S5b, W2b, BE-01, BE-09, BE-12, CU-04, EC-13 ... EN-05 |
| 561-580 | D07h to D07k | CU-01, BE-01, EC-07, EC-19, G5, S1 ... |
| 581-599 | D08b, D08 | EC-01 again (three), EC-02, EC-11, EC-06, BE-01 ... |

What the respondent meets that looks like an earlier screen:

| Now at | Slot | Earlier twin | Was at | Difference |
|---|---|---|---|---|
| 473 | P7b | P7a | 157 | speaker's view on immigration reversed |
| 481 | P5b | P5a | 167 | "bar" for "allow" school prayer |
| 497 | P6a | P6b | 186 | gun sales for abortions |
| 504 | SO-04/Cases/1 | SO-04/Cases/2 | 194 | male for female |
| 512 | S4.a/Cases/2 | S4.a/Cases/1 | 204 | permanent for temporary |
| 515-518 | EC-01/D07c/today-investor, -working, -coop, -public | EC-01/Common/1 to /4 | 78-81 | "In the United States today" for "In the economy I ultimately want" |
| 520 | EN-01/Cases/2 | EN-01/Cases/1 | 213 | 2% for 0.5% of income |
| 536, 544, 552, 568, 576, 584, 592 | S5b.e/Cases/1, P3a, P1a, EN-11/Cases/2, S1.f/Cases/1, P10a, C4b.a/Cases/2 | S5b.e/Cases/2, P3b, P1b, EN-11/Cases/1, S1.f/Cases/2, P10b, C4b.a/Cases/1 | 235, 256, 270, 290, 302, 312, 321 | one detail each |

All 13 second halves come back **in the same order** as the first halves, about 270 to 316 questions later in this run. In the optional map, the "This question" marker moves from column 14 back to **column 1** at Question 515. Positions for all six answer sets are in `logs/twins.json`; the full 81-row sequence is `logs/walk-480-560.md`; images are `run-agree-phone-pos478` to `pos522`, `sheet-480-520-lookalikes` and `map-514`, `map-515`.

## Ranked findings

### L1. Second pass replays earlier screens (high; bank order and content)
Fix: put the two halves of each pair next to each other, or cut one; merge D07/D08 items into their topics; at minimum announce the second pass and say why a scenario returns. If halves were separated on purpose for scoring, check with the scoring reviewer before moving them.

### D2. A lost browser cookie means Question 1, with a misleading or missing explanation (high impact, frequency unknown; API/storage and Survey UI)
Guest drafts are tied only to one browser cookie.
- **Repro A:** at Question 501 clear cookies, then reload. Result: intro and Question 1, empty draft, no notice (`cookie-lost-reload-500.png`).
- **Repro B:** clear cookies, then answer. Result: "This survey's saved draft is no longer there", blaming another tab. "Keep these answers" saved all 503 answers. "Start a new survey" discards them without a confirmation. Reloading at this point instead gives Question 1; the page holds 501 answers but local backup holds only the one unsent (`cookie-lost-500.png`).
- **Fix:** keep a full local copy until submission, offer it when the server returns nothing, confirm before starting again, correct the wording. A full local copy of political answers is a privacy decision for the owner.

### D3. Signing in or out mid-survey swaps to a different, possibly empty survey (high; Survey UI and account; **code reading only**)
`Survey.tsx` line 230 rebuilds the survey whenever the owner changes. Signing in, which the site header allows on this page, loads the account draft; the guest draft is not attached automatically. With no account draft the person sees Question 1, unexplained. The guest draft survives, but "Save draft to my account" on the history page disappears once one answer creates an account draft. Sign-out or an expired session does the reverse.
Possible trigger, **unconfirmed**: `middleware.ts` rebuilds its response for each cookie it sets (lines 57 and 74), so if a session is split over several cookies only the last refreshed one reaches the browser. That could sign someone out on a token refresh. Check session lifetime and cookie sizes in production.
Fix: offer "continue your 500-answer draft" at sign-in; use the `getAll`/`setAll` cookie methods.

### D4. A version change restarts everyone in progress (high when it happens; API/storage)
Drafts are looked up by exact version (`storage.ts` line 168). An open page is told to Refresh; the refresh shows Question 1. The notice mentions only recent unsaved answers. **Simulated** by faking the server replies; the version is 08.9 throughout this repository's history, so it is not shown to have happened. Fix: migrate drafts, or say clearly that the old draft cannot continue.

### D5. A 404 on load is treated as "no draft" (medium; Survey UI line 114)
**Repro:** make GET `/api/d8/progress` return 404 at Question 501. Result: Question 1, no error (`load-404.png`). A 503 correctly shows "could not be loaded". The route returns 404 when `D8_MODE` is off. Fix: treat 404 as an error.

### D6. Unsent answers silently dropped after closing a fresh branch (medium severity, rare; Survey UI lines 81 to 94)
**Repro, run with the database stand-in refusing writes:** answer `G4a.a/Common/1` "Different groups...", answer its five follow-ups and one more, press Back seven times, change to "Voters directly" and let it save; then saving fails for 8 answers; reload. Result: **all 8 lost, Question 195 back to 187, status "Saved", no notice.** The page had just promised they were "kept in this browser". They remain in local storage unused.
Cause: the backup is accepted only if 60% of its last 10 remembered answers match the server, but the server drops closed-branch answers. Fix: compare only answers on the open path.

### D7. Closed follow-ups are forgotten after a reload (medium; API and Survey UI)
Close a branch, change it back on the same page: answers return. Close it, **reload**, change it back: all five are asked again (186 to 190). The server stores only the open path (`server.ts` line 33). This really is the same question twice. Fix: store closed answers separately, or warn that they will be removed.

### D8. A stale tab or device shows an old position (medium; Survey UI lines 411 to 412)
**Repro:** leave a second device at Question 441 while the first reaches 501. On return it still shows 441 with "Saved". After one answer it jumps to 501 with a notice. Returning to a page sends pending answers but never fetches new ones. Fix: refresh the draft when the page becomes visible.

### L9. Follow-ups opened behind, without a notice (medium; Survey UI)
See the table above: 601 to 197, and the wrap from 607 to 186.

### L10. Browser Back after submitting shows a blank survey (low to medium; Survey UI)
Results page, then browser Back: intro and Question 1 (`back-after-submit.png`). Fix: link to the finished result.

### L11. Possible false "another tab or device" notice (low; Survey UI line 340; **notice from code reading, not seen on screen**)
If a save succeeds but its reply is lost, the retry gets a 409 and the merge path runs. The test confirmed that sequence with one tab and no loss. The code then sets that notice, but the next answer clears it, and my script kept answering, so I did not capture it.

## Disruption tests

| Test | Depths | Result | Lost | Sent back |
|---|---|---|---|---|
| Reload straight after an answer | 20, 250, 500, 597 | Same question | 0 | No |
| Close and reopen tab | 20, 250, 500, 597 | Same question | 0 | No |
| Offline, 5 answers, online | same four | "You're offline", then saved | 0 | No |
| Offline, 5 answers, reload | same four | Browser error page, then restored | 0 | No |
| Two tabs, same question answered differently | 250, 500 | First saved answer kept, other offered, notice shown | 0 saved; later choice set aside | No, moved forward |
| Two tabs, different questions | 250, 500 | Combined | 0 | No |
| Second device 60 behind | 500 | D8 | 0 | **Looks so** |
| Hidden 45 seconds (simulated event) | 500 | Same question | 0 | No |
| Browser Back then Forward; history link then Back | about 503 | Leaves the survey, returns to same question | 0 | No |
| Edit closes a branch, then reversed | about 500 | Restored on same page; D7 after reload | 0 / 5 | To the edited question |
| Edit opens a branch | about 500 | 496 to 186-190, then 501 | 0 | **Yes** |
| Triple taps, 6 questions | 501-507 | One move per question | 0 | No |
| Key "1" pressed 134 times in 12 s | 507-522 | 15 answers, none skipped | 0 | No |
| Cookie cleared, then reload | 20, 500 | D2 | **All** | **Question 1** |
| Cookie cleared, then answer | 20, 500 | Blocking notice | 0 if "Keep" chosen | No |
| Database refuses 8 saves, reload, recovers | 250, 500 | Restored and saved | 0 | No |
| Same, after closing a fresh branch | 187 | D6 | **8** | **Yes** |
| 503 on load / 404 on load | 500 | Error with retry / D5 | 0 | 404: **Question 1** |
| Version change (simulated) | 500 | D4 | Draft unreachable | **Question 1** |
| Submitted in another tab, same revision | end | Notice with link to result | 0 | No |
| Submitted in another tab, this one a revision behind | end | No notice until the next answer | 0 | After reload, Question 1 |

"Cookie cleared" leaves the old draft in the database, unreachable from that browser. Early test rows say `saved:false`; that was a letter-case mistake in my helper, later fixed. Loss checks read the saved draft directly.

## What was stubbed

- **App source: unmodified.** Only `.env.local` was added, plus two test packages installed without saving.
- **Database:** PGlite (Postgres compiled to run in-process) with the repository's own D8 storage, account and finish migrations, behind a small stand-in for Supabase's REST API. Real `storage.ts`, routes, revision trigger, constraints and finish function ran. Save-conflict findings are from a **local stand-in; confirm against the real database**.
- **Scorer:** a stub returning 82 "hidden" grades. **Sign-in service:** none.
- Slot IDs were read from React's own element keys. Development server, not a production build.

## Not verified

- The real database, network, hosting timeouts and production build; what is deployed now.
- Real phones, Safari, in-app browsers; the "phone" was Chrome emulation.
- Anything signed in. Guest cookie expiry (set to one year) was treated as equal to clearing it.
- Whether `www` and non-`www` addresses both serve the survey. The guest cookie is tied to one host, so switching would show Question 1.
- Which build the tester used. The survey page was substantially rewritten at 15:51 on 31 December; the launch version (13:14) had no local backup and, on a save conflict, replaced the page's answers with the server's, or with nothing (read from git history, not run).

## Files
`logs/` run logs (`run-*.jsonl`), `events-*.json`, `run-summary.json`, `disrupt-*.jsonl`, `late.txt`, `static-routing.txt`, `twins.json`, `walk-480-560.md`. For the 503 and D6 tests use `disrupt-d.jsonl`; the same tests in `disrupt-c.jsonl` are superseded, because a save sent during page unload slipped past the simulated failure. `screenshots/`. `scripts/` (`standin.mjs`, `lib.py`, `fullrun.py`, `disrupt.py`, `late.ts`, `static.ts`, `analyze.py`).
