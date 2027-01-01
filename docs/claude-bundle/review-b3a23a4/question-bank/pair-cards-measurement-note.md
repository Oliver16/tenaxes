# Pair cards: what changes in the measurement

For the scoring and methodology owner. The goal is to agree on this before pair cards are built.

**Nothing here has been tested on people.** The expected effects below are reasoning, not results.

## What is at stake

A mirror pair asks about the same rule twice and changes one fact, such as which side benefits.

- **Far apart,** the pair catches a difference the person may not notice they made. It also catches forgetting, tiredness, mood and misreading. We cannot tell these apart.
- **Side by side,** the pair shows whether the person will stand by a difference they can see. Some people will even out their answers to look fair.

These are two different measures. The first is closer to an unnoticed double standard. The second is a considered view. A result page that tells people what they believe has a better claim to the second.

## What to expect

- Fewer mismatches inside pairs, so the 20 "paired cases" review prompts will fire less often. I can't say how much less.
- The difference that remains means more, because the person saw it and kept it.
- "Same answer" makes matching easier, so it pushes the same way.
- Bands X.1 to X.6 read the principles N1 to N6, not the gap between halves. Showing the principle first can still pull both scenario answers toward it.

## Today's pairs are already mixed evidence

At `b3a23a4` many halves differ in several facts. P5a is about an essay on prayer and P5b about a film on capital punishment. A gap there cannot be put down to one cause. The site says so in its own note on those pairs. So the choice is not between a clean separated measure and a new one. **The separated measure no longer exists in this edition.**

## Can old and new results be compared?

- Single answers: with care. The wording matches edition 08.9 again, but the setting is different.
- Gaps inside pairs: no. Do not pool them, trend them or show them side by side.
- Friends who took different editions: leave pair gaps out of the comparison, and say why.

## Order and storage

Pick at random which scenario comes first, for each pair. Store with the draft, set once by the server and copied into the result:

- the layout (`separate` or `card`) and the edition
- which half came first, for each pair
- whether "Same answer" was used
- whether the first answer was changed after the second scenario appeared

The last two are the only signs we will have that people are evening out their answers. They should never affect a score.

## Options

| | For | Against |
|---|---|---|
| **A. Always side by side, first answer visible** | Clearest to the reader. Ends the "I already answered this" complaint. | Strongest pull toward matching answers. |
| **B. Side by side, first answer hidden until the second is given** | Less pull. Still one screen. | The switch line "You said agree" has to go. People can remember an answer from ten seconds ago. May feel like a trap. |
| **C. Mostly A, with a few pairs kept apart as a labeled consistency check** | Keeps a small measure of unnoticed differences. | Brings back the complaint for those pairs, so it must be explained on screen. |

## Recommendation

**Use A, and call it a considered view.** The survey's job is to describe what people think, and testers took the separated pairs for a fault. Change the methodology page and the wording of the 20 prompts in the same release. "You drew a line between these two cases" is accurate. "Your answers are inconsistent" is not.

Do not ship C at first. If the consistency measure matters later, add it as an optional block at the end, with a heading that says what it is.

## What would settle it

Once there is traffic, give new respondents A or B at random, and a small consenting group the matched pairs far apart. Compare:

1. how often the two halves differ
2. how many people stop at or just after a pair
3. how often people change the first answer
4. whether the same people answer the same way two weeks later

Set the sample size before starting, from the smallest difference that would change the decision. If A and B give similar gaps, keep A. If A removes most of the gaps that B shows, reopen the question.
