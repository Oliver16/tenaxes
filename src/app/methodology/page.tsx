import Link from 'next/link'
import { permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Methodology — Polyaxis',
  description: 'How Polyaxis routes questions, displays 412 beliefs, compares responses and evaluates 82 political profiles.',
}

export const dynamic='force-dynamic'

export default async function MethodologyPage({searchParams}:{searchParams?:{version?:string}}) {
  if (searchParams?.version) permanentRedirect('/methodology')
  return (
    <main className="paper min-h-screen px-4 py-10">
      <article className="mx-auto max-w-3xl space-y-6 rounded-xl bg-white p-6 leading-relaxed text-slate-800 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-widest">Polyaxis · Survey and scoring model 08.9</p>
        <h1 className="text-4xl">How your belief genome works</h1>
        <p>The genome shows the positions you chose. Your political matches come from a separate set of rules applied to your answers. A color change alone cannot change a match.</p>
        <h2 className="text-2xl">Which questions you see</h2>
        <p>Allow about 90 minutes. This is a reading-time estimate. You can return to a saved draft from your history in the same browser or account. Each path begins with 550 of the 701 questions. Earlier answers can open up to 151 follow-ups. If you revise an answer, the scorer excludes follow-ups that no longer apply. A skip or an unsure response supplies no evidence for or against a belief.</p>
        <p>Connected choices show an ordered range. Choose one step. For example, less, equal and more are alternatives. A separate option lets you say that it depends. Only steps marked “Also” include earlier positive steps. The survey records the single answer you select.</p>
        <h2 className="text-2xl">Updating an earlier survey</h2>
        <p>Your draft keeps its question edition. Finish it first, then open your private result and choose “Update your survey” if available. You can see how many answers will carry over before you start. A wording clarification can keep your answer. A new situation, changed choice or different decision requires a fresh answer. We also set aside dependent answers until the new path is known.</p>
        <p>Complete the open questions to get a separate result. We score the entire active set together using the same 412 bands and 82 profile rules. You can review carried answers before submitting. The original result and its links remain unchanged. Across editions, a difference can reflect the situation you were asked about as well as a change in your views.</p>
        <h2 className="text-2xl">What the colors mean</h2>
        <p>The 18 chromosomes contain 412 visible bands. Another 35 readings appear in the details. Each reading uses one question. For example, keeping a handgun at home and carrying one in public have separate bands.</p>
        <p>For an ordered band, a lookup table assigns each eligible answer a position between −100 and +100. When several eligible codes in one answer apply, their positions have equal weight. An unmapped selection leaves the reading off the scale. Named choices instead preserve the chosen category or set of categories. Their shades imply no ranking.</p>
        <h2 className="text-2xl">Comparing two people</h2>
        <p>We count each visible band once when both people have a comparable position. We exclude skipped, unsure, neutral, unasked and off-scale readings. Two different positions count as one difference. On an intensity scale, two different strengths on the same side also count, and we identify them separately. Named choices match only when the selected sets are identical.</p>
        <h2 className="text-2xl">Tensions and political matches</h2>
        <p>We check 33 principle-and-case rules and 69 paired prompts for specific combinations of answers. A flagged pair is a reason to look closer. Context can explain why you draw a distinction.</p>
        <p>The scorer evaluates 82 profiles. Each has its own defining conditions, supporting evidence, exceptions and conflicts. The rules distinguish full matches, qualified matches with reservations, narrower areas of agreement and shared features. A profile can be withheld when evidence is missing or conflicts with a defining condition. You may fit several profiles or none. For a profile with more defining beliefs opposed than supported, we show no match. Rejecting ancestry as a basis for belonging rules out ethnic nationalism. Evidence for one part of a defining belief can support a narrow finding. For example, favoring accommodation for newcomers alone does not establish support for accommodating both newcomers and established minorities. Counts of colored bands do not determine the grade, and a grade is not a probability.</p>
        <p>Across 354 simulated response sets, all 29,028 profile records matched the reference scorer. This checks that the implementation reproduces the rules. Accuracy for real respondents remains unestablished.</p>
        <h2 className="text-2xl">Privacy and earlier results</h2>
        <p>Comparison links share visible positions for up to 30 days. Each visible position comes from one question, so someone with the link may be able to infer nearly every displayed answer. Revoking the link stops future access through it. Anyone who has already saved an image can keep it. Earlier survey results retain their original scoring.</p>
        <Link className="block text-violet-800 underline" href="/archive/reports">Find earlier results</Link>
        <Link className="block text-violet-800 underline" href="/d8/survey">Start the survey</Link>
      </article>
    </main>
  )
}
