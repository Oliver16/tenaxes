# Personal findings from the Polyaxis genome

**Queued for review.** This is an optional report for the result owner. Admin analytics cannot request a report for an individual. Generating, saving and sharing are separate decisions. The backend is disabled by default. Explicit consent and server configuration are required.

See [the six-section UI contract](deep-dive-claude.md), [the current sample](deep-dive-v10-sample.json) and [the earlier paired example](deep-dive-sample.json).

## Writing rubric for deep-dive-10

Write one integrated portrait, typically 650–850 words in seven to nine paragraphs for a rich profile, under a three-to-seven-word title that captures the central dilemma in ordinary language. In each middle paragraph, aim for one sentence of direct evidence and use the rest to develop consequences, objections and connections across topics. Keep the citation trail in the evidence disclosure. Open with an interpretation of the reader's moral purpose that can be tested against several choices. Give more space to the implications than to recounting the answers. Explain who gains discretion, what someone risks or which conditions would let the commitments coexist. Test another plausible explanation against a particular answer. Clearly distinguish interpretation from recorded choices. Use the next paragraphs to test how that principle shapes freedom, legitimate authority and the shared purpose of society. Connect assumptions about human judgment to the discretion given to officials who can make the same mistakes. Weave these ideas together wherever evidence allows. A paragraph should depend on the one before it.

Spend about two thirds of the essay on what people could achieve together. Where the evidence supports it, give the economy two connected paragraphs. Trace how a decision to finance or direct production affects who gets to decide and who shares the benefits. Use at least three distinct choices to explain how this arrangement might serve the opening moral aim. Relate it to moral obligations and the ability to act freely. Explain what people should be able to achieve together outside the economy, and how institutions could support that goal. Use shared ideas to connect the examples. Avoid organizing the essay around a single policy dispute.

Return to the opening moral idea at the end. Use the strongest relevant exception to narrow the thesis. Explain what the evidence establishes and where it stops. End with the positive aspiration that survives this test. Keep unrelated tensions in other findings. Leave hypothetical predictions out of the essay and put any clarifying question in the follow-up field.

These are prompts for interpretation, never a diagnosis or a fixed moral typology. The same answers can sustain different explanations. The model should make uncertainty explicit and use fewer words when evidence is thin.

The evidence index points to directly relevant answers already selected for the report. It adds no new questionnaire data. The server checks that the essay cites at least four distinct available topics and two distinct available moral topics, lowering each floor to the available count. The prompt asks for a citation from each available group covering moral obligations, economic power, distribution and provision, shared life, freedom, legitimate power and human judgment. The seven groups are checked in the fictional sample test only. They do not reject a live reading. Reviewers must still judge whether the interpretation follows from the cited material.

**Follow-ups.** State one concrete choice in ordinary speech. Aim for fewer than 20 words, with one short reason explaining what would change. Keep the decisive detail. A longer sentence might still be fair, so “harsher” alone loses the point of a question about an unfair sentence. Ask about a missing reason or boundary, avoiding a second vote on a settled question. Read the short setup and question together. Can someone answer it without looking up a term, decoding “the former” or remembering a case several hundred questions ago?

## What should a reader learn?

Aim for a 20-second first read with an expandable evidence trail. Use plain English, second person and as many distinct, well-supported findings as the evidence warrants. Each one should change what the reader understands about the combination of answers. A list of top matches adds little to the existing results.

| Reader question | Evidence required | Reject |
|---|---|---|
| What principle keeps showing up? | Two independently answered cases in different topics. Describe the shared decision rule and its scope. | Counting a repeated slot, mirrored prompt or derived profile as independent confirmation. |
| Where does my answer change? | Cite both sides, identify the changed condition and distinguish the alternatives. | Calling two different contexts inconsistent. Inferring motives. |
| Which label fits only part of my view? | Use the displayed grade, its actual supporting rules and any documented limit or exception. Show what the label leaves out. | Regrading, inventing an affiliation, presenting a shared belief as identity or treating a missing signal as opposition. |
| What would resolve a real ambiguity? | Up to four optional, distinct neutral questions. Explain why each matters. Accept any subset together. | Asking someone to defend a belief or to answer a skipped item. |

Show evidence coverage separately. A skipped item, a recorded “Not sure”, a gated question and an off-scale answer are different. None establishes ignorance, unwillingness or a position. Avoid confidence percentages. If nothing clears the evidence threshold, return an honest insufficient-evidence state without a model request.

**Example of the desired reading, using hypothetical evidence.** “You’d elect lawmakers to handle ordinary bills and reserve constitutional amendments for a public vote. The distinction appears to be which decisions need direct consent. Would you also require a public vote to repeal an ordinary law?” Only use this reading when both examples are explicitly supported. Two profile names alone cannot establish either condition.

## Request and display contract

1. Show an owner-only preview of the categories being sent. Explain that positions may reveal political opinions and identify OpenAI as processor. Obtain explicit opt-in on the private results page. No automatic reports on submit, comparison, admin view or link access.
2. Verify result ownership on the server. Reconstruct the correct edition, route, presentation and carries. Use the existing scorer and display rules as the authority. Traverse the whole genome locally. Minimize the provider input to vetted evidence, including contrary evidence where available. Strip identifiers, links, timestamps, exact order, raw answer maps and free text.
3. Reuse the legacy OpenAI provider's Responses API transport, strict schema, cancellation, usage limits and store=false setting with a D8-specific adapter. Select evidence locally, then request the five grouped readings and linked optional questions. A bounded second OpenAI request writes the essay headline from the completed text and edits prompt wording and setup using the linked readings. Keep the original title and questions if that edit fails validation or times out. For each changed nonblank reply, send only the baseline finding, its sources, the question and the current reply. Keep all unrelated readings identical. Clearing a reply restores its initial finding locally. Bind every reference to the current evidence packet. Never let the model change scores, fill gaps or alter survey content.
4. Render readable source labels and the actual selected positions locally. Let the reader open both sides of a tension. Clarification is optional and affects only the interpretation. Permit declining, deleting or retrying without losing a prior accepted report. Block concurrent duplicate billing. Invalidate on answer, edition, presentation, rubric or model change.
5. Keep outputs private and separate from the administrative dashboard. Log status, duration, usage and version only. Before persisting reports, implement owner-only access, deletion on result deletion and a clear retention policy.

## Release gate

Use synthetic complete, sparse, all-skipped, mixed, reused-answer, mirrored, changed-edition and deliberately conflicting profiles. Require correct references, correct direction, no fabricated positions and zero private data in prompts, analytics, logs or public responses. Blind reviewers should check that every sentence follows from its cited evidence, survives counterevidence and offers information beyond the labels. A schema cannot verify that prose is true. Withhold unsupported readings and test owner denial, consent withdrawal, stale requests, refusal, timeout, retries and deletion before enabling generation.
