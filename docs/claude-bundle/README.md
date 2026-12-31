# Claude bundle for Polyaxis (D8 UI lane)

Written 31 Dec 2026 for ChatGPT/Codex to review, apply, commit and deploy. Claude does not commit, push or deploy.

Base: production `main` at `2a62fa9` ("Log D8 submission failure stages without recording private data").

## Piece 1: results renderer fixes (ready)

Apply from the repo root:

    git apply --check docs/claude-bundle/renderer/renderer.patch
    git apply docs/claude-bundle/renderer/renderer.patch

The patch touches only two generated files:

- `src/app/d8/genome-view.js`
- `src/app/d8/genome.css`

Full copies are in `renderer/files/` if you prefer to copy them over. They are generated: do not hand-edit. Sources are in `renderer/tools/` (`view_src.js` → `port.py` + `tensions_src.js` → `genome-view.js`; `style_src.css` → `scope.py` → `genome.css`).

No change to `GenomeResults.tsx`, `genome-model.ts`, APIs, scoring or the bank. `mount(root, D, C)` keeps the same signature and reads the same data.

### What it fixes (from the results QA report, 28 issues)

- No signed fit numbers anywhere ("+100" appeared on 15 of 82 overlays). Fit is words only.
- "agrees on X of Y" now counts the way the scorer does: rules resting on the same answers count once. Unsettled beliefs are shown ("9 of 10 · 1 not settled"). Qualified matches show the scorer's own reason. Grades are unchanged.
- New "Not enough answers" group using the scorer's `insufficient` flag; skip-everything no longer reads as "82 Not a match".
- Blank and skipped bands say why; skipped bands have a dashed outline and a key entry.
- Profile search shows a results list (arrow keys, Enter, empty message).
- Keyboard: genome and rings are one tab stop each with arrow-key movement, Home/End, Enter to open, visible focus, spoken labels.
- Zoom: role=dialog, focus moves in, is trapped, and returns on close.
- Phone Back closes band → region → closed instead of leaving the page (history.pushState/popstate).
- View and chosen profile are kept in the URL hash (`#view=ring&profile=social-democracy`). A friend overlay is deliberately not kept there.
- Internal rule codes (e.g. ECON.02.552) and "(FE)"-style endings removed from display.
- Contrast fixes on chips and counts; print stylesheet.

### Checks run in Claude's test copy

- `npx tsc --noEmit` clean; `node --check genome-view.js` clean.
- Full Playwright pass (4 samples, all views, all tension filters, overlay, comparison, swap axis, 12 zooms, phone 390): no page errors, 0 px overflow.
- 35 scripted checks in the Next page pass; taps at 390/360/320.
- axe-core violations: desktop Matches 1 → 0, desktop region zoom 7 → 0, phone genome/overlay/comparison/zooms 18 → 0 each.
- Desktop genome, comparison, swapped axis and band zoom are pixel-identical to before.

### Not checked

Safari, Firefox, real phones, screen readers. Printing from an emulated phone adds a blank second page. Please run the repo's own type-check and build after applying.

### For the owner to confirm

- Some profiles move from "Not a match" to "Not enough answers" (2 of 38 for one sample).
- Reworded scorer note: "Some questions bear on its defining beliefs only in part, so at most half of the evidence looked for is settled."

## Piece 2: survey fixes (ready for review)

    git apply --check docs/claude-bundle/survey/survey.patch
    git apply docs/claude-bundle/survey/survey.patch

Touches only `src/app/d8/Survey.tsx` and `src/app/d8/survey.css` (full copies in `survey/files/`; the .tsx copy is named `Survey.tsx.txt` so it does not enter the repo type-check). Built on the production versions at `2a62fa9`: `surveyChoices` and the "Included" tag are kept; the ladder hint is reworded. No API, bank or routing change. It was tested against Claude's stand-in API only, so please test against the real `/api/d8/progress` and `/api/d8/submit` before deploying.

### What it fixes (from the survey QA report and the live second pass)

- Lost answers: an answer is recorded at the tap; the label reads "Saving…" until the server confirms; saves use `keepalive` and flush on `pagehide`/hidden; unsent answers are backed up in localStorage until confirmed and merged back on load. Tab closed 60 ms after an answer: before 2 of 3 kept, after 3 of 3.
- Offline: retries on `online`, on return to the page and with backoff. 3 offline answers then reconnect: before 1 of 4 saved, after 4 of 4.
- Save status sits in the question card and in a bottom bar while unsent (it was off screen at 360 px), with screen-reader announcements.
- Double tap: a new question ignores answers for 400 ms and answers must be at least 700 ms apart. Taps 420 to 600 ms apart: before 2 answers, after 1.
- Keyboard: Enter and Space act on the focused control; the new question takes focus.
- After editing from the review list there is always "Back to the finish" / "Next open question".
- Length: intro above question 1 ("it takes about 90 minutes to finish", no question count), reassurance line, and time left at the person's own pace after 20 answers.
- Submit failure state: says answers are saved, offers "Try again", keeps the submit button.
- Two-tab conflict: answers are merged and the notice shows the differing question with "Use this one instead". If the draft was submitted or cleared elsewhere: "Keep these answers" or "Start a new survey".
- Review list: collapsible sections by chromosome, search, "Not sure or skipped" filter (616 answers open in 70 ms).
- Spacing reset no longer flattens paragraphs; 44 px targets; compact header after question 1; map behind "Show map".

### Checks

`npx tsc --noEmit` clean; 70-question desktop and 390 px touch runs with all answers saved and no page errors; no overflow at 360/390/1440; axe-core 0 violations in the survey.

### Known gaps and judgment calls

- The 700 ms minimum between answers silently drops a deliberate second answer made sooner than that. Tune or remove if it feels sticky on a real phone.
- A second tab left open after submitting still cannot link to the finished result: the client does not know the `sessionId`. Needs the API to return it (see below).
- Unsent answers sit unencrypted in localStorage until saved; discarded after 30 days.
- Intro copy, time-left wording and the submit-failure message are new and need the owner's approval.
- Not tested: real phones, Safari, Firefox, screen readers, the production API.

### Backend/bank items raised by this work

- `progress` route: accept only changed answers (every save sends all answers today).
- Submit: idempotency key or return the existing `sessionId` when a draft was already submitted.
- `storage.ts` `fetchProgress` filters by version, so a version bump hides drafts.
- `src/app/d8/survey/page.tsx`: drafts link inside a landmark, 44 px tall. `Header.tsx`: hide "Begin" on the survey.
- Bank: CU-06/Repair/Example, /Funding and /Schooling carry the lead "How should government encourage people to reduce waste?" but ask about traditional moral standards. Full wording table is in the survey QA report.

## Piece 3: landing fixes and stickier scroll (ready for review)

    git apply --check docs/claude-bundle/landing/landing.patch
    git apply docs/claude-bundle/landing/landing.patch

Touches six files under `src/app/d8/`: `Landing.tsx`, `landing.css`, `landing-stage-view.tsx`, `landing-stage.ts`, `landing-try.tsx`, `landing-data.json`. Full copies are in `landing/files/` (TypeScript copies carry a `.txt` ending so they stay out of the repo type-check). Built on production at `2a62fa9`; your `mounted()` resize guard is kept.

### What it changes

- Stickier scroll: on touch devices each of the five scenes is a snap stop (`html.d8l-snap`, set only while the landing is mounted and pinned); each scene holds still for part of the scroll; a half-finished change completes without moving the scroll position. Mouse wheels do not snap; scenes hold longer instead (`--hold`, `--gap` in `landing.css`).
- Sharing copy corrected: the link shares your position on each band, which in most cases shows how you answered that band's question; not your name, follow-up answers or matches.
- Length stated at the hero and closing buttons as a time only, by the owner's decision: "Takes about 90 minutes. Progress saves automatically, so you can stop and come back." No question count anywhere.
- "Start the survey" fully visible at 360x640, 390x664, 390x844, 844x390 and 375x553.
- Stray line and wedge during the fold removed (rounded corners on very thin bars).
- Try-it questions: arrow keys only move; Enter, Space or click commits; focus follows to the next question.
- Social democracy counted as 10 defining beliefs (was 11) to agree with the results page: example A agrees with 9, B with all 10.

### Checks

`npx tsc --noEmit` clean; no page errors or overflow at 1440, 1024, 390, 360, 844x390; axe-core 0 violations; reduced motion shows 0 animations. Blank resting stops (reviewer's method): 200 px swipes 8 of 20 before, 0 now; single wheel clicks 18 of 50 before, 0 of 50 now; Page Down 0 of 6. Hard phone swipes visit scenes 1, 2, 3, 4 in order.

### Not checked

Real phones (iPhone Safari first), Mac trackpads, the page under the real site header (the hero's first-screen fit was measured with a 66 px header), `next build` after these edits.

## Items in ChatGPT's lane found by the reviews

See the four QA reports Oliver has (results, survey, site-wide, live second pass). Highest: scoring labels that look wrong for two personas; extremist labels under "Shared beliefs only"; invite lost when the survey is finished in another tab; share consent text understates that almost every shared position reveals the exact answer; "Sample profile" menu item opens the retired product; three CU-06 questions under the wrong heading; no privacy policy/terms/footer.
