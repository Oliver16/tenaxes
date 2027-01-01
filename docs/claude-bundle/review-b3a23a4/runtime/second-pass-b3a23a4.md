# Polyaxis survey page: second pass

Commit tested: `b3a23a4f2a2f7e4d3027c09357540c2da5fd15fb`. The checkout is unchanged. Local and synthetic only: no request to polyaxis.org, Supabase or Vercel; no git writes.

## Verdict

- **No deploy on 31 December would by itself have sent a mid-survey guest back to the start.** A launch-build draft opened at the same question, with every answer, on each later build.
- **The launch build (13:14 to 15:51 ET) had real, reproduced resets to Question 1**, showing a misleading "changed in another tab" notice. A tab opened then keeps that code until it is reloaded.
- **Mid-survey testers did not get the new wording.** Drafts started before 19:35 stay on the old questions until submitted, so they still met the near-identical pairs.
- **Of the eight defects: 1 mostly fixed, 1 partly fixed, 6 unchanged.** PR #105 fixes signing in well, but adds a lockout (N1).

## What a mid-survey tester saw after each commit

Times are commit times. I did not check when each was actually live. "Draft" below is a guest draft started on the launch build with 250 or 514 answers.

| Commit | Draft opened on it | What changed for that person |
|---|---|---|
| `e721622` 13:14 | Question 251 / 515 | Launch. The label named the topic and the map was always visible, so at 515 it read **"Question 515 · Ownership and enterprise"** and the map marker returned to the first column. **Strongest loop impression of any build.** |
| `2a62fa9` 14:22 | Same (survey files identical; not run separately) | Logging only |
| `9a2f2d9` 15:51 | Same question, all answers | Rewritten survey page: topic label gone, map hidden by default, local backup added. Wrong lead line corrected on three questions (`CU-06/Repair/Example`, `Funding`, `Schooling` had "reduce waste"). |
| `7e424dd` 19:09 | Same | 50 questions reworded in place. Earlier answers kept, not re-asked, no notice. |
| `563bdca` 19:35 | Same, old wording kept | New drafts get edition `cases-1`; existing drafts stay on the original. No notice. |
| `b3a23a4` 19:57 | Same, old wording kept | Save-to-account flow |

Question order, routing and the version number (08.9) are identical across all six. A tab left open across each step kept saving, and reloaded at the right place (each adjacent pair tested, plus a launch tab against the final server).

### Launch-build faults that really do look like a reset

| Trigger, at about 501 | Result |
|---|---|
| Guest cookie lost, then **one more answer, no reload** | Jumps straight to **Question 1**, "550 open now", "Saved", and "Your progress was changed in another tab or on another device" |
| Signs in from the page header, then one more answer | The same jump to **Question 1**. The guest draft still exists on the server. |
| Saves fail for 30 answers, then reload | **501 back to 471, 30 answers lost.** The only warning was a small "Not saved / Retry". |
| One save's reply is lost | One later answer dropped, leaving a gap the page returns to at the end |

On `9a2f2d9` and `7e424dd`, signing in from the header also showed Question 1, immediately and with no explanation.

**Ask the tester:** roughly when did they open the tab, did they sign in, did they see a "changed in another tab" message, and did the label say Question 1?

## The eight defects on b3a23a4

| # | Defect | Status | Evidence and what remains |
|---|---|---|---|
| 1 | Lost guest cookie shows Question 1 | **Unchanged** | Reload at 501: intro, empty draft, no notice. "Start a new survey" still has no confirmation. The new "save to an account" button is a way to avoid it. Now also causes N1. |
| 2 | Signing in or out mid-survey | **Sign-in mostly fixed; sign-out unchanged** | See next section |
| 3 | Version change restarts everyone | **Partly fixed** | Editions handle wording changes without touching 08.9. Changing the 08.9 version itself still shows Question 1 (simulated). A later edition can now lock people out: N2. |
| 4 | 404 on load treated as no draft | **Unchanged** | Question 1, no error |
| 5 | Unsent answers silently dropped | **Unchanged** | Same repro: 8 answers lost, 195 back to 187, "Saved". Now also causes N1. |
| 6 | Closed follow-ups forgotten after reload | **Unchanged** | All five `G4a.a/Common/1` follow-ups asked again at 186-190 |
| 7 | Stale tab shows old position | **Unchanged** | Second device still shows 441 when the first is at 501 |
| 8 | Browser Back after submitting | **Unchanged** | Blank Question 1 |

Improved: an answered question now says "Reviewing question N", "You already answered this question", with a "Resume where you left off" link. Edits that open follow-ups still give no notice.

## Accounts after PR #105 (run with a synthetic sign-in service)

| Situation | What happens |
|---|---|
| Guest at 502 signs in, no account draft | "Your progress is still here". After "Save my progress and continue": **same question, all 501 answers, edition kept**; reload is fine |
| Guest at 501 signs in, account has 30 answers | Says neither draft was overwritten. "Resume account draft" opens **Question 31**. The screen shows no counts, so the person cannot see which draft is the long one. The guest draft remains and reopens at 501 after sign-out. |
| Signs in from another tab | The survey tab switches to the same choice screen |
| Signs in while saves are failing | Blocked with a clear message |
| Signs up | Told to confirm by email, then sign in; guest draft stays. Email confirmation itself not exercised. |
| Signs out mid-survey, or the session ends | **Question 1, no explanation.** The account draft is safe and returns on sign-in (sign-out case at 503). |
| Guest result, signs in, "Save to my account" | Saved. After sign-out it can no longer be opened in that browser, as intended. |

**Overwritten:** no path found. **Duplicated:** none; the row is moved, not copied, and a unique constraint prevents a second account draft (constraint from reading). **Shown empty:** yes, after sign-out or session end.

## New defects

### N1. Leftover local entry locks a signed-in person out of the survey (high; `D8Account.tsx`, `Survey.tsx`)
Any stored guest entry counts as "unsent guest answers" and replaces the survey with a screen offering only "Sign out and keep going as a guest" and "Manage drafts".
- **Repro:** at 501 lose the guest cookie, answer once, reload, then sign in to an account with a 200-answer draft.
- **Result:** the account draft cannot be opened. Following the advice (sign out, answer, wait for "Saved", sign in) does **not** clear it. Nor does a reload.
- Defect 5 leaves the same kind of entry. From the code, it clears only when a guest page discards it after 30 days, when the app version changes, or when site data is cleared.
- **Fix:** count only entries that belong to the current guest draft; remove ones that cannot be applied; always offer "Resume account draft".

### N2. The next edition will lock out `cases-1` drafts and results unless old editions stay supported (high when it happens; `storage.ts`, `server.ts`)
**Simulated** with a copy of the app whose only known edition was renamed `cases-2`:
- `cases-1` draft: "Your progress could not be loaded", and "Try again" never helps.
- Open tab: told to Refresh, which would lead to that same error.
- Saved `cases-1` result: fails with a 503.
- Untagged draft: still opens.

The release notes in `docs/d8-question-patches.md` do say to keep earlier editions, but nothing in the code enforces it. Fix: support a list of editions, with a test that opens one draft and one result from each.

### N3. Session split over two cookies can sign a person out, then show Question 1 (medium; `middleware.ts`; existed before these PRs)
This was unconfirmed in my first report. Now **reproduced locally**: when the session needs two cookies and the server refreshes it, only the second is sent back. Reloading 14 seconds later signed the person out and showed Question 1. Reloading at once worked, because the browser repaired it. A one-cookie session with the same wait stayed at Question 501.
An ordinary synthetic session was 2,898 characters against a 3,180 limit, so it fits in one cookie; I used a very long email address to exceed it. Real session sizes need checking. Fix: use the `getAll`/`setAll` cookie methods.

### N4. Signed in and offline: switching tabs hides the survey (medium; `D8Account.tsx`)
Answer two questions offline, switch away and back. The survey is replaced by "Could not load your drafts and results", and stays so after reconnecting until "Check again" is pressed. No answers were lost. Fix: keep the survey on screen when this background check fails.

## Wording changes and editions

- **Draft in progress:** stays on its edition. Nothing is re-asked and there is no notice.
- **Saved result:** keeps its edition and answers. A complete original-edition result offers "Update your survey".
- **Taking the update:** the test person kept 361 answers and had 239 to go. It opens at **Question 16** and skips through numbers (16, 18, 20, 21 ...). A note explains this, but it sits at the top of the page. Someone who forgets they chose this could call it a reset. 276 of the 338 changed questions are marked to be asked again.
- **Wording edited inside the same edition (simulated):** new text appears at once, old answers are kept against it, no notice. The project's own notes forbid this; nothing prevents it.
- **Old tab meeting a new-edition draft (from reading only):** a tab opened before 19:35 would fail to save repeatedly and show "We can't save right now".

## Full runs

| Run | Path | Saves (all 200) | Answered question re-shown unprompted | Answers lost |
|---|---|---|---|---|
| Phone 390x844, agree-leaning | 607 | 522 | 0 | 0 |
| Desktop 1440, changes mind often | 612 | 569 | 0 | 0 |

- The phone run showed **exactly the same 607 slots in the same order** as on `7e424dd`.
- Late block still at 454 to 599. `G4a.a/D07e/authority` is at 529 and its five follow-ups still come at the end, 600 to 604.
- In the new edition all 13 scenario pairs have different stories (for example `P5b` is now a film about capital punishment, not school prayer). That should weaken the "same question again" impression. They still return in the same order, and topics still restart in the late block. Changing two facts at once may affect pair comparisons: one for the scoring reviewer.

## Stand-ins

- App source unmodified in `app/` and in the four earlier builds under `hist/` (`2a62fa9` was compared, not run). `hist/cases2` is my altered copy for N2 and the wording test.
- Real storage code and D8 migrations on an in-process Postgres (PGlite), behind a small stand-in for Supabase's REST and sign-in services. Stub scorer. Confirm storage and sign-in findings against the real services.
- Builds ran side by side on ports 3951 to 3956, sharing one database and cookies. Browser local storage is not shared between ports, so **unsent local answers were not carried across deploys** in these tests.
- "Open tab across a deploy" sent the old page's requests to the newer server.

## Not verified

- Production: real deploy times, caching, hosting, database, session length and cookie sizes, whether saves failed that day.
- Production build, real phones, Safari, in-app browsers.
- Email confirmation, password reset, two real devices on one account.
- Which build or trigger any real tester met.

## Files

`logs/`: `run-*.jsonl`, `run-summary.json`; defects `disrupt-d1.jsonl`, `disrupt-d2.jsonl`; accounts `extra-acct.jsonl`, `extra-acct2.jsonl`, `extra-f2.jsonl`, `extra-g2.jsonl`; deploys `extra-dep.jsonl`; launch faults and editions `extra-g1.jsonl` (replaces `extra-f1.jsonl` and the edition part of `extra-dep.jsonl`, where my script stopped early). `screenshots/`: start with `deploy-514-launch.png`, `launch-cookie-lost.png`, `signin-gate-both.png`, `signin-lockout.png`, `update-start.png`. `scripts/`.
