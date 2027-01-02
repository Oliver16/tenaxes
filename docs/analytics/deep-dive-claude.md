# Claude handoff — Deep Dive

Build the private results experience for **Deep Dive** on a new UI branch from the backend commit. Leave the survey bank, scoring, sharing, OpenAI provider, API, migrations and deployment to their existing owners. No production rollout from the UI branch.

## Integration checkpoint

Start from the reviewed head of [PR 115](https://github.com/Oliver16/tenaxes/pull/115) on `codex/deep-dive`. Work in a separate branch. Treat the v11 fixture as a static response for local development only. Keep the existing six sections, field names and privacy boundaries. The rubric version is for compatibility, never a visible heading.

For the first review, show the same private result at three points in the flow. Capture the pre-consent page, the generated reading with evidence expanded and one revised finding alongside its previous version. Include mobile and desktop. No real profile data in recordings, logs or screenshots. Use the earlier paired fixture below for revision behavior.

The server selects the essay focus privately, then writes and validates the report. The client still makes a single POST after consent. Show one pending state without artificial percentages. Do not display internal planning data. The JSON shape is unchanged. Existing v10 history remains readable. Only request a new generation when the owner explicitly opts in.

## Where it belongs

Add an action on the owner's genome page linking to `/d8/results/[sessionId]/deep-dive`. Include a clear return to the same genome. Reuse the existing `.d8g` results layout, type scale, warm paper, violet labels, restrained white cards, monochrome pill controls and real header. Scope new CSS. Keep generated genome files untouched. No separate dashboard aesthetic, chatbot, typing animation or new match score. Never mount this action on samples, invitations, friend comparisons or public results.

## Six sections in deep-dive-11

Use [deep-dive-v11-sample.json](deep-dive-v11-sample.json) for the current first reading. Render one title followed by the full essay. Allow four to ten paragraphs and avoid fixed heights. Keep the section index available so readers can jump to questions or evidence. Split `reading` on blank lines into escaped paragraphs in a single column around 65ch wide with 1.6 line spacing. Avoid intervening headings, cards and truncation. Keep supporting and qualifying evidence together in a disclosure at the end. Keep follow-ups in their own section with the short setup above each question. On revision render the active reading and title together. Historical versions also have a complete plain text reading. Ignore any legacy passages when using that field.

The essay now develops a positive social vision and an economic argument before examining a specific tension. Preserve its order and paragraph breaks. Do not insert topic labels or extract a separate economy card, summary or quotation. Above the title show the section label only once. Keep a visible route to the optional questions without putting a form inside the essay. Use the full title in the question-to-finding link and bind by ID even after a title changes.

Use the response's ordered `sections` array of `{id,title}`. For the first five entries group the active version's findings by `section` in server order. The sixth uses its questions. Preserve every finding. There is no three-card limit. Keep the first synthesis visible, use a compact section index with counts, and make individual details and evidence easy to expand. Keep navigation usable at phone widths. An empty section means the evidence did not support a finding. Say so briefly and never fill it with invented content.

| ID | Display title | Purpose |
|---|---|---|
| philosophy | Your political philosophy | A connected overview with a real limit |
| principles | Your governing principles | Rules that recur in different contexts |
| tensions | Your internal tensions | Contradictions, possible exceptions and context changes |
| convention | Where you break from convention | Cross-cutting combinations. No population rarity claims |
| relationships | Your ideological relationships | Grade, supporting answers and limits on fit |
| questions | Questions worth exploring | Optional clarifications, each scoped to one finding |

Every question has a stable `findingId`. Show “Updates [finding title]” beside it and a link back to the finding. A finding keeps its ID even if its title changes. On success, highlight just the IDs in `changedIds` relative to the immediately preceding version. Give each a “Compare with previous” toggle. A cleared reply restores the first reading for that finding. Never highlight another card just because its evidence overlaps. For non-adjacent comparisons compute differences by ID. Preserve open cards and scroll position.

The v11 sample has 11 findings. Its four prompts point to `philosophy-1`, `tensions-5`, `tensions-6` and `tensions-7` in order. Check that the first link returns to “A say in a living landscape” and the next three open their own evidence. These are fixture assertions only. Read all counts and links from the active response.

## Reader experience

1. Fetch on entry, never generate on entry. Initially show **Deep Dive**, a concise explanation and an unchecked consent box. Suggested copy — “Generate a private interpretation of my results. Send selected questions and answers, profile evidence, coverage summaries and any replies to OpenAI. These may reveal political opinions.” Link to privacy. Explain that Polyaxis retains all versions until deletion. Use **Generate my Deep Dive**. Leave the genome fully usable if unavailable.
2. Show **AI-generated interpretation** and the newest reading first. Lead with the synthesis and make every other finding reachable. Keep the source trail collapsed under **Why this reading?** Resolve support and counter IDs against that version's sources. Show supporting and qualifying evidence separately. Never use a percentage, imply a diagnosis or expose internal identifiers.
3. **Add context** contains zero to four optional questions. Show the setup (the `why` field) first, immediately followed by the question in larger type and a labelled 600-character field with a counter. Start with the latest replies. Let readers answer any subset together, change them or clear them. No required responses. “Leave out names and identifying details. Your replies only change Deep Dive.” Confirm the OpenAI disclosure before each submit. **Update my reading** sends one request with all currently nonblank replies. Never autosubmit. Preserve unsent text in component state on errors. No local storage, URLs, analytics events or logs containing replies.
4. Display previous versions read-only. Clearly distinguish original survey evidence from clarification replies. Clearing a reply omits it from the next interpretation. Older versions still retain it. Allow comparison with the first reading. On version 8 disable generation while keeping history and deletion accessible.
5. Confirm **Delete Deep Dive** with “Delete every reading and reply? Your survey, genome and matches will stay the same.” Clear local state after success. Do not call the result deletion endpoint. Cancel pending display updates on sign-out, navigation or deletion. Refetch after a timeout before offering retry.

## API contract

Use same-origin credentials, cache no-store. Base path is `/api/d8/results/{sessionId}/deep-dive`. GET, POST and DELETE return `{available,generation,upgradeAvailable,revision,rubric,sections,history}`. History is oldest first. Echo both generation and revision from the loaded report on POST. If a reload changes generation, discard unsent replies and reset card IDs. Never reapply old replies automatically. If upgradeAvailable is true, offer a fresh reading with an empty replies object, the current generation and current revision. Keep earlier readings viewable and separate by generation. Do not compare cards across generations. The TypeScript types Dive and Prompt live in `src/lib/d8/deep-dive.ts`. Use type-only imports because the module is server-only. Render all prose as escaped plain text. Only the server calls the OpenAI Responses API.

Both mutations require `X-D8-Action: deep-dive`. POST also requires `Content-Type: application/json`. The browser supplies Origin. Never send scores, survey answers, prompt text, profile IDs or a model selection.

Initial POST

```json
{"consent":true,"revision":0,"generation":null,"replies":{}}
```

### Earlier deep-dive-2 responses for revision tests

Use [deep-dive-sample.json](deep-dive-sample.json) as an earlier two-version fixture for development only. Do not submit its revision IDs to the current endpoint. This is the actual result of the OpenAI run on the fictional sample, including the simulated replies. For the initial state set revision to 1 and slice history to the first item. For the updated state use the full file. Never import this file as a fallback in the production UI.

The sample contains 24 findings and four questions. Example second POST using the fixture generation identifier:

```json
{
  "consent": true,
  "revision": 1,
  "generation": "284ed9ce-7ad1-46e0-9d54-db32bfb5f2c7",
  "replies": {
    "q1": "I misread the protest question. Officials should never shut down a peaceful protest just because they disagree with its message. They can redirect a march if it blocks emergency access.",
    "q2": "Preventing crime matters when choosing between fair sentences, but five years for that shoplifter would be wrong. I mistakenly read it as a maximum, not the sentence being imposed.",
    "q4": "I would start with sanctions and humanitarian aid after a limited attack. I would send troops if an invasion threatens to overthrow the ally’s government and its own forces cannot stop it."
  }
}
```

Verify only principles-3, tensions-6 and tensions-9 change. Question q3 was intentionally left blank. Its court-ruling finding and the other 20 untouched findings stay identical. Testing another version should change q1 alone, then remove q1, retaining the others in both request bodies. Check that the other readings still match the preceding version exactly.

A refinement keeps the question set stable. Cite reply sources just like answer sources, clearly labelled as later context. Use only IDs returned by this result. An unchanged submission returns the existing history. DELETE takes no body.

| Response | UI action |
|---|---|
| available false or 503 disabled | Hide generation. Existing history and delete remain available. |
| 400 / 413 / 415 | Check consent, IDs, length and JSON. Keep edits. |
| 403 / 404 | Clear private state. Offer return to private results. |
| 409 busy / stale | Reload current revision. Never silently replay an old submission. |
| 422 insufficient_evidence | Explain that too few distinct answers support a reading. |
| 429 limit | Keep the saved report. Avoid automatic retry. |
| 502 generation_failed / 503 temporarily_unavailable | Retain the last good reading. Allow a manual retry after reloading. |

## Acceptance

Test guest owner, signed-in owner and unauthorized browser. Verify no request to OpenAI before consent. Exercise zero, one and four prompts, two replies together, edits, clearing a reply, stale tabs, failed generation, version navigation, deletion during generation, and return to an unchanged genome. Test 320 and 375 px widths, keyboard navigation, focus after update, and screen-reader announcements. Send screenshots and the UI PR for review. Use the linked fixture until the backend is enabled in a test environment.
