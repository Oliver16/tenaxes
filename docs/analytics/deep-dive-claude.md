# Claude handoff — Deep Dive

Build the private results experience for **Deep Dive** on a new UI branch from the backend commit. Leave the survey bank, scoring, sharing, OpenAI provider, API, migrations and deployment to their existing owners. No production rollout from the UI branch.

## Where it belongs

Add an action on the owner's genome page linking to `/d8/results/[sessionId]/deep-dive`. Include a clear return to the same genome. Reuse the existing `.d8g` results layout, type scale, warm paper, violet labels, restrained white cards, monochrome pill controls and real header. Scope new CSS. Keep generated genome files untouched. No separate dashboard aesthetic, chatbot, typing animation or new match score. Never mount this action on samples, invitations, friend comparisons or public results.

## Reader experience

1. Fetch on entry, never generate on entry. Initially show **Deep Dive**, a concise explanation and an unchecked consent box. Suggested copy — “Generate a private interpretation of my results. Send selected questions and answers, profile evidence, coverage summaries and any replies to OpenAI. These may reveal political opinions.” Link to privacy. Explain that Polyaxis retains all versions until deletion. Use **Generate my Deep Dive**. Leave the genome fully usable if unavailable.
2. Show **AI-generated interpretation** and the newest reading first. One to three concise findings cover patterns, tradeoffs, profile fit or limits. Keep the source trail collapsed under **Why this reading?** Resolve support and counter IDs against that version's sources. Show supporting and qualifying evidence separately. Never use a percentage, imply a diagnosis or expose internal identifiers.
3. **Add context** contains zero to four optional questions. Show each question, why it matters and a labelled 600-character field with a counter. Start with the latest replies. Let readers answer any subset together, change them or clear them. No required responses. “Leave out names and identifying details. Your replies only change Deep Dive.” Confirm the OpenAI disclosure before each submit. **Update my reading** sends one request with all currently nonblank replies. Never autosubmit. Preserve unsent text in component state on errors. No local storage, URLs, analytics events or logs containing replies.
4. Display previous versions read-only. Clearly distinguish original survey evidence from clarification replies. Clearing a reply omits it from the next interpretation. Older versions still retain it. Allow comparison with the first reading. On version 8 disable generation while keeping history and deletion accessible.
5. Confirm **Delete Deep Dive** with “Delete every reading and reply? Your survey, genome and matches will stay the same.” Clear local state after success. Do not call the result deletion endpoint. Cancel pending display updates on sign-out, navigation or deletion. Refetch after a timeout before offering retry.

## API contract

Use same-origin credentials, cache no-store. Base path is `/api/d8/results/{sessionId}/deep-dive`. GET, POST and DELETE return `{available,revision,rubric,history}`. History is oldest first. Use the latest top-level revision for writes. The TypeScript types Dive and Prompt live in `src/lib/d8/deep-dive.ts`. Use type-only imports because the module is server-only. Render all prose as escaped plain text. Only the server calls the OpenAI Responses API.

Both mutations require `X-D8-Action: deep-dive`. POST also requires `Content-Type: application/json`. The browser supplies Origin. Never send scores, survey answers, prompt text, profile IDs or a model selection.

Initial POST

```json
{"consent":true,"revision":0,"replies":{}}
```

Example successful GET after initial generation, with fictional evidence

```json
{"available":true,"revision":1,"rubric":"deep-dive-1","history":[{
  "revision":1,"rubric":"deep-dive-1","edition":"cases-2","model":"fixture","createdAt":"2027-01-01T12:00:00Z",
  "findings":[{"kind":"tradeoff","title":"Who gets the final vote?","reading":"You give elected lawmakers the final say on ordinary bills and voters the final say on constitutional changes. The dividing line may be how hard a decision is to reverse.","support":["answer:A","answer:B"],"counter":[]}],
  "questions":[
    {"id":"q1","text":"What makes a constitutional change different for you?","why":"This could distinguish permanence from public legitimacy.","refs":["answer:B"]},
    {"id":"q2","text":"When, if ever, should voters be able to overturn an ordinary law?","why":"This helps identify the limits of delegation.","refs":["answer:A"]}
  ],
  "replies":{},
  "sources":[{"id":"answer:A","kind":"answer","topic":"A","text":"Ordinary bills — elected lawmakers decide."},{"id":"answer:B","kind":"answer","topic":"B","text":"Constitutional amendments — voters decide."}]
}]}
```

Refinement POST

```json
{"consent":true,"revision":1,"replies":{"q1":"Changing the basic rules needs broader consent.","q2":"Only if a petition reaches a high threshold."}}
```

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

Test guest owner, signed-in owner and unauthorized browser. Verify no request to OpenAI before consent. Exercise zero, one and four prompts, two replies together, edits, clearing a reply, stale tabs, failed generation, version navigation, deletion during generation, and return to an unchanged genome. Test 320 and 375 px widths, keyboard navigation, focus after update, and screen-reader announcements. Send screenshots and the UI PR for review. Use the fixture above until the backend is enabled in a test environment.
