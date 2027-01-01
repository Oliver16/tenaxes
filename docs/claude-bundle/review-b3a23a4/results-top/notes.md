# Results page top: notes

Use `results-top-b3a23a4.patch`. The other two patches are kept for the record only:
`results-top-563bdca.patch` (main after #104) and `results-top.patch` (7e424dd, which has no Explore or Update rows, so its second button is just "Edit").
No `src/components/*` change was needed, so there is no components patch.

## Cause

1. `genome.css` has `.d8g .wrap{padding:28px 12px 56px}` (phones) and, later, `.d8g .wrap{padding-top:44px}`. That is page padding for the genome. `ShareGenome` also used `class="wrap py-3"`; the genome.css rule is more specific, so `py-3` lost. The share card got 44px + 16px card margin above and 56px below.
2. Explore, Update and Edit were separate `<details class="mx-auto max-w-5xl px-5 py-2">`, each with 8px padding, 12px summary padding and a 12px margin from `.d8g details`. That is about 75px a row, with no card, on a different width and left edge from the share card and title.
3. The title and switcher are written by `genome-view.js` inside its own host element, so everything React rendered came before them.
4. #105 then put the whole account card (`D8Account`, which renders `SaveGuest`) above all of that, pushing the title to 895px at 360 wide.

No empty wrapper or min-height was involved. No negative margins are used in the fix.

## Change

- `GenomeResults.tsx`: React renders the eyebrow and title, then one row of two buttons: **Share or compare** (tinted) and **Save, explore, edit** (plain). Each opens one card below the row; one open at a time.
- The second card holds the account/save block, then Explore answers by profile, Update your survey and Edit a copy, as matching rows.
- Everything stays mounted while closed, so friend sync and form text survive.
- `results/[sessionId]/page.tsx`: passes `<D8Account>` into `GenomeResults` as `account` instead of rendering it above. Also shown under the message on the "could not open" and error states.
- `ShareGenome.tsx`: its `<details>` became the card. A waiting invite still opens it. A dropped-friend notice still shows when it is closed. "Saved friends" went from h3 to h2 to fix heading order.
- `EditCopy.tsx`, `ProfileContext.tsx`: class names only.
- `results-top.css` (new): all styling. `genome.css` and `genome-view.js` are untouched.
- **Auto-open**: a signed-in person whose result is still a guest record gets the second card opened on load. AuthModal sends people back here after email confirmation, and "Save to my account" is the last step. This costs one extra `GET /api/d8/account` per load for signed-in people only. An `onLoaded` callback on `D8Account` would avoid it, if its owner prefers.

Why two buttons: four full labels need three 44px lines at 360px, and a scrolling chip row hides the later ones. Two fit on one line with sharing first. Cost: Save, Explore, Update and Edit are one tap further away.

The generated view still contains its own eyebrow and title; the new CSS hides them with `display:none`, so there is one visible h1. Cleaner later: have `tools/port.py` omit them.

## Measurements (b3a23a4, CSS px from page top, signed-out guest)

| Viewport | Title before | Title after | Switcher before | Switcher after | First band before | First band after |
|---|---|---|---|---|---|---|
| 360x740 | 895 | 104 | 953 | 210 | 1357 | 614 |
| 390x844 | 853 | 104 | 914 | 213 | 1318 | 617 |
| 768x1024 | 815 | 128 | 902 | 215 | 1175 | 488 |
| 1440x900 | 831 | 144 | 950 | 263 | 1210 | 523 |

- Horizontal overflow: 0 at all sizes, closed and with each card open.
- Targets at 360 wide: 159x44 and 163x44. Everything inside the cards is at least 44x44.
- axe-core: before, `region` (3 nodes, the account card outside `<main>`). After: none, closed or open.

## Checked (desktop Chrome with phone emulation)

- Share: both card links, create link, waiting invite, add friend, friend in the overlay menu, comparison.
- Explore: choose a profile, open a topic. Update: goes to `/d8/survey#update`. Edit: goes to `/d8/survey#revised`. Draft request unchanged.
- Save: sign-up dialog opens; Escape returns focus to its button.
- Keyboard: Enter and Space toggle, focus stays on the button, visible ring, logical tab order.
- Four views, overlay, zoom and its Escape at 360 and 1440. Print: title and genome print, buttons and cards do not.
- 404 and 500 states, new-edition result, dropped friend.
- Fresh extract of b3a23a4: patch applies, `next build`, `tsc`, d8 tests pass.

## Which blocks appear when

- Share, Explore and Edit: anyone who can open the result (the guest browser that made it, or the owning account). The link-and-friends part of Share also needs the sharing API to answer OK.
- Update: only results from the original question edition.
- Sign up / Sign in to save: signed out. "Save to my account": signed in, result still a guest record.

## Stubs

None in the app. Playwright (`scripts/lib.py`) answers `/api/d8/*` and Supabase calls in the browser with synthetic data: the repo's own `src/app/sample/example.json`, a synthetic friend, and a fake session cookie for the signed-in case. Environment: `D8_MODE=preview` and dummy Supabase values (`env.sh`).

## Not verified

Real phones, Safari/iOS, a real sign-in, email confirmation or transfer, the real APIs, and screen reader output. The patches for the two older commits were built and type-checked; the 7e424dd one was not opened in a browser.

## Other issues seen, not fixed

- "Begin" in the header on a results page invites someone who has finished to start again. `Header.tsx`.
- The card repeats the title ("Your belief genome", then "Full genome / Your genome"), and its intro is six lines on a phone. Together they take about 250px before the first band. `genome-view.js`.
- "Lay a profile over it" sits above the genome, before a first-time viewer has seen it. On phones it could follow the genome. Its "Nothing" option is unclear on its own.
- At 768 wide the "Search profiles" placeholder is cut off.
- Account block: square violet buttons next to the page's pills, a link to the page you are already on, and a time with seconds. `D8Account.tsx`, `SaveGuest.tsx`.
- `/methodology` tells people to choose "Update your survey" and `/d8/g/...` says "Compare with a friend". Both still exist, one tap deeper or under "Share or compare", so the wording could be updated.

## Shots

`shots/before-*` and `shots/after-*` are b3a23a4. `shots/563bdca/` holds the before set for the page in the owner's screenshot.
