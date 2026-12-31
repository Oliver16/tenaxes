import {loadBank} from '@/lib/v3/bank-server'
import {POLITICAL_PROFILES} from '@/lib/political-families'
import {TENDENCIES} from '@/lib/political-profile'
import {references} from '@/lib/archetype-sources'
import Link from 'next/link'
import type { Metadata } from 'next'
import { AXES } from '@/lib/instrument'
import QuestionDistribution, { getBankDistribution } from '@/components/QuestionDistribution'

export const metadata: Metadata = {
  title: 'Methodology — Polyaxis',
  description: 'How Polyaxis routes questions, displays 412 beliefs, compares responses and evaluates 82 political profiles.',
}

export const dynamic='force-dynamic'

const coreAxes = Object.values(AXES).filter(axis => !('is_facet' in axis))
const facetAxes = Object.values(AXES).filter(axis => 'is_facet' in axis)

function SectionHeading({ number, title, kicker }: { number: string; title: string; kicker?: string }) {
  return (
    <div className="mb-6 mt-16 scroll-mt-24">
      <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
        <span>{number}</span><span className="h-px w-8 bg-blue-300" />{kicker}
      </div>
      <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{title}</h2>
    </div>
  )
}

function AxisTable({ axes, label }: { axes: typeof coreAxes; label: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="divide-y divide-slate-100">
        {axes.map(axis => (
          <div key={axis.id} className="grid gap-1 px-5 py-3 sm:grid-cols-[1.15fr_1.5fr] sm:items-center">
            <div className="font-semibold text-slate-900">{axis.name}</div>
            <div className="text-sm text-slate-500">{axis.pole_negative} <span className="px-1 text-slate-300" aria-hidden="true">↔</span> {axis.pole_positive}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default async function MethodologyPage({searchParams}:{searchParams?:{version?:string}}) {
  if (searchParams?.version !== '2' && searchParams?.version !== '3') return (
    <main className="paper min-h-screen px-4 py-10">
      <article className="mx-auto max-w-3xl space-y-6 rounded-xl bg-white p-6 leading-relaxed text-slate-800 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-widest">Polyaxis · Survey and scoring model 08.9</p>
        <h1 className="text-4xl">How your belief genome works</h1>
        <p>The genome shows the positions you chose. Your political matches come from a separate set of rules applied to your answers. A color change alone cannot change a match.</p>
        <h2 className="text-2xl">Which questions you see</h2>
        <p>Each path begins with 550 of the 701 questions. Earlier answers can open up to 151 follow-ups. If you revise an answer, the scorer excludes follow-ups that no longer apply. A skip or an unsure response supplies no evidence for or against a belief.</p>
        <p>Connected choices show an ordered range. Choose one step. For example, less, equal and more are alternatives. A separate option lets you say that it depends. Only steps marked “Also” include earlier positive steps. The survey records the single answer you select.</p>
        <h2 className="text-2xl">What the colors mean</h2>
        <p>The 18 chromosomes contain 412 visible bands. Another 35 readings appear in the details. Each reading uses one question. For example, keeping a handgun at home and carrying one in public have separate bands.</p>
        <p>For an ordered band, a lookup table assigns each eligible answer a position between −100 and +100. When several eligible codes in one answer apply, their positions have equal weight. An unmapped selection leaves the reading off the scale. Named choices instead preserve the chosen category or set of categories. Their shades imply no ranking.</p>
        <h2 className="text-2xl">Comparing two people</h2>
        <p>We count each visible band once when both people have a comparable position. We exclude skipped, unsure, neutral, unasked and off-scale readings. Two different positions count as one difference. On an intensity scale, two different strengths on the same side also count, and we identify them separately. Named choices match only when the selected sets are identical.</p>
        <h2 className="text-2xl">Tensions and political matches</h2>
        <p>We check 33 principle-and-case rules and 69 paired prompts for specific combinations of answers. A flagged pair is a reason to look closer. Context can explain why you draw a distinction.</p>
        <p>The scorer evaluates 82 profiles. Each has its own defining conditions, supporting evidence, exceptions and conflicts. The rules distinguish full matches, qualified matches with reservations, narrower areas of agreement and shared features. A profile can be withheld when evidence is missing or conflicts with a defining condition. You may fit several profiles or none. Counts of colored bands do not determine the grade, and a grade is not a probability.</p>
        <p>Across 354 simulated response sets, all 29,028 profile records matched the reference scorer. This checks that the implementation reproduces the rules. Accuracy for real respondents remains unestablished.</p>
        <h2 className="text-2xl">Privacy and earlier results</h2>
        <p>Comparison links share visible positions for up to 30 days. A position may reveal an exact answer. Revoking the link stops future access through it. Anyone who has already saved an image can keep it. Earlier survey results retain their original scoring.</p>
        <Link className="block text-violet-800 underline" href="/methodology?version=3">Earlier survey methodology</Link>
        <Link className="block text-violet-800 underline" href="/d8/survey">Start the survey</Link>
      </article>
    </main>
  )
  const edition=await loadBank()
  if(searchParams?.version!=='2')return <main className="paper min-h-screen px-4 py-10">
    <article className="mx-auto max-w-3xl space-y-6 rounded-xl bg-white p-6 leading-relaxed text-slate-800 sm:p-10">
      <h1 className="text-4xl">How Polyaxis works</h1>
      <p>The survey asks {edition?.items.length} position questions and 48 priority questions. The 18 dimensions organize 91 narrower topics and 37 proposed groupings. These are descriptions of the answers you gave, with no population percentile or diagnostic claim.</p>
      <h2 className="text-2xl">Survey versions</h2>
<p>New surveys use edition {edition?.edition}. A saved draft keeps its original edition, including the wording, premises, topic assignments, scoring directions, weights, question types, policy pairings, sampling families and belief links. Publishing affects new attempts. Previous reports and the original fictional examples keep their original questions. Comparisons with historical figures exclude revised statements and premises.</p>
<p>Each edition uses the same scoring rules below. The publication checks cover unique questions, valid topics, priority pairs and preservation of the original minimum context coverage. They do not establish that new wording measures the intended belief. The original panel results do not validate later edits.</p>
<h2 className="text-2xl">From answers to positions</h2>
      <p>Each position response r runs from −2 to +2. We calculate z = k × r / 2, where the key k is +1 or −1 so opposite wording points in the same direction. For each topic, commitment, dimension, wording direction and principle or applied subset, the score is the sum of w times z divided by the sum of w over numeric answers in that set. With no numeric evidence the score is unavailable. Each question starts at weight 1. Published weights may range from 0.01 to 100. This edition has {edition?.items.filter(q=>q.weight!==1).length} active questions with custom weights. Weight affects influence on the mean. Coverage, independent contexts and individual answer marks still count each response once. Zero is neutral. Skips, uncertainty and missing answers are excluded and tracked separately.</p>
      <p>Answer by answer shows each item on a −100 to +100 scale. Dots on that chart show dimension means, excluding separate topics that do not measure the named poles. The signature plots the means of 37 commitments grouped by dimension. Each dot in the split view uses only its own register. A missing mean gets no marker.</p>
      <p>The homepage cycles through 24 fictional respondents. The waveform shows 37 commitments. A hollow point at the center means missing data. The transitions are illustrative. Tap a short name to see both defining positions. A comparison requires both, so fewer than three may appear.</p>
      <p>Moving a slider simulates the same direction for every topic it covers. A value of +15 or higher supports the positive side, -15 or lower supports the negative side, and values in between support neither. For example, Worker Influence controls both bargaining and worker voice. Other topics retain the example's original evidence. The nine comparisons use 16 topics, so some sliders only change the waveform. Resume clears the edits.</p>
      <p>Both modes use the report's definition checks and select up to three qualifying comparisons covering the most distinct positions with the fewest labels. For display and equally broad selections, the homepage favors the highest minimum absolute topic score, then the larger remaining score, the most recently edited relevant slider and finally the full name alphabetically. These simulated overlaps cannot establish independent answer evidence or confidence and never change a survey result.</p>
      <p>For independent support we require at least 70% numeric coverage, two contexts per key and both key means at least 0.15 from zero on the same side. A narrower topic pointing the other way in at least two contexts blocks pooled support. Weak, mixed, insufficient and structurally limited evidence cannot establish a position.</p>
      <p>A context is a distinct decision or situation. For example, steel tariffs framed for and against protection count as one situation. Within each topic or commitment, each context with a numeric answer counts once per wording direction it represents and once overall. Skips and uncertainty add no contexts. Repeated items still enter the weighted mean. Contexts are assigned by editorial judgment, so meeting this minimum does not prove that the questions are statistically independent. Group changes take effect only with a published edition.</p>
      <h2 className="text-2xl">Value priorities</h2>
      <p>A seeded schedule samples two situations from each of 12 families, from 48 available pairs. Each pair links one unique policy question to one concrete trade-off. Each family needs at least two pairs. A pair in a family of n has inclusion probability 2/n. Changing a pairing or its family changes which questions travel together or how often they appear. A and B must represent corresponding alternatives in both rounds. Order and side placement are randomized reproducibly. These 48 answers do not change position scores. Each option may link to either pole of a topic as exact or related, or remain unlinked. Only two exact links with independent support on both sides and a directional numeric preference in the trade-off establish a value conflict. Related and unlinked options still record preferences. A reversal requires opposite nonzero numeric preferences after correcting side order.</p>
      <p>Arrows point to the selected option. Strong preferences use thicker lines. Exclusive choices use a standard line with a separate label. Equal priority, neither option, not sure and skips remain distinct and have no direction.</p>
      <p>Revised trade-off wording or mappings are excluded from the original editorial themes. For recurring editorial themes we divide selections by direct comparisons with a chosen side. Each counts once regardless of strength. A scenario may contribute to two themes. Themes with at least two comparisons appear in order of frequency, then selections, then name. These counts depend on the options offered and cannot establish a general ranking.</p>
      <h2 className="text-2xl">Ideals and practice</h2>
      <p>For each eligible grouping, the gap is the applied mean minus the principle mean. Both registers require at least two numeric responses covering both keys and at least half their questions. Withheld groupings are excluded. Alignment uses 100 × (1 − RMS gap / 2), rounded, across eligible groupings spanning at least 12 dimensions. A largest absolute gap of at least 0.50 caps the rating at 89, and 0.75 caps it at 81. We abstain when the RMS of register means is under 0.30 and the largest gap is below 0.75. The provisional bands begin at 65, 82 and 90. This measures alignment, not honesty.</p>
      <h2 className="text-2xl">Comparisons and limits</h2>
      <p>Political traditions are available for manual comparison. The Political Types tab highlights up to three traditions with at least one corroborated defining position, ordered by the number corroborated out of two. Ties are alphabetical. A partial overlap does not qualify as a match. Proposed defining positions have directional requirements tied to specific source passages. Unspecified traits are omitted. We do not assign a political type or calculate a similarity percentage. Historical comparisons use source-backed estimates on unchanged questions only. Listed figures require five shared questions across three dimensions and two sources. Shared and opposed views are ordered by raw counts.</p>
      <p>Research checks use fictional cases and simulations. They do not establish validity for real respondents. Previous results retain their original scoring. Each saved report preserves the bank version, wording, seed, answers and computed evidence together.</p>
      <Link className="block text-violet-800 underline" href="/methodology?version=2">Earlier survey methodology</Link>
    </article>
  </main>
  const distribution = await getBankDistribution()
  const aiAnalysisEnabled = process.env.AI_ANALYSIS_ENABLED === 'true'
  const totalQuestions = distribution?.totals.total ?? 350
  const conceptualQuestions = distribution?.totals.conceptual ?? 108
  const appliedQuestions = distribution?.totals.applied ?? 242
  const tradeoffScenarios = distribution?.totals.tradeoffScenarios ?? 48
  const tensionGroups = distribution?.totals.tensionGroups ?? 24

  return (
    <main className="paper method min-h-screen bg-slate-50 text-slate-700">
      <section className="method-intro">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-16">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-violet-700">Polyaxis v2.2 · Methodology</p>
          <h1 className="mt-5 max-w-4xl text-5xl font-black tracking-tight sm:text-7xl">How your answers<br/>become a <em>profile.</em></h1>
          <p className="mt-7 max-w-3xl text-lg leading-relaxed text-slate-700">
            See what each dimension measures, how we score your answers, and where the evidence gets thin.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [String(totalQuestions), 'questions'],
              ['18', 'dimensions'],
              [String(tradeoffScenarios), 'tradeoffs'],
              [String(POLITICAL_PROFILES.length), 'archetypes'],
            ].map(([value, label]) => (
              <div key={label} className="method-stat">
                <div className="text-4xl tracking-tight">{value}</div>
                <div className="mt-1 text-xs uppercase tracking-wider text-slate-400">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-16">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm" aria-label="Methodology sections">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">On this page</p>
            <div className="space-y-2 text-slate-600">
              <a className="block hover:text-blue-700" href="#architecture">1. Architecture</a>
              <a className="block hover:text-blue-700" href="#bank">2. Question bank</a>
              <a className="block hover:text-blue-700" href="#experience">3. Taking the test</a>
              <a className="block hover:text-blue-700" href="#scoring">4. Scoring</a>
              <a className="block hover:text-blue-700" href="#tensions">5. Value tensions</a>
              <a className="block hover:text-blue-700" href="#archetypes">6. Archetypes</a>
              {aiAnalysisEnabled && <a className="block hover:text-blue-700" href="#ai-analysis">7. Deeper Analysis</a>}
              <a className="block hover:text-blue-700" href="#validation">{aiAnalysisEnabled ? '8' : '7'}. Validation</a>
              <a className="block hover:text-blue-700" href="#limits">{aiAnalysisEnabled ? '9' : '8'}. Limits & privacy</a>
            </div>
          </nav>
        </aside>

        <article className="min-w-0">
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">The short version</p>
            <p className="mt-3 text-lg leading-relaxed text-slate-800">
              Polyaxis measures <strong>positions</strong> on 11 core axes and <strong>political style</strong> on seven facets.
              It asks the same mind two kinds of question—principles in the abstract and choices with consequences—then
              compares the answers. Dedicated tradeoff links reveal which value wins when two endorsed values cannot both have their way.
            </p>
          </div>

          <section id="architecture">
            <SectionHeading number="01" kicker="Instrument architecture" title="Eighteen dimensions, not one left–right line." />
            <p className="text-lg leading-relaxed">
              Each dimension is bipolar and reported from −100% to +100%. The midpoint means the weighted evidence landed
              between the two poles; it does not automatically mean apathy. Because the dimensions are scored independently,
              combinations that look unusual in a two-axis model are allowed to remain unusual.
            </p>
            <div className="mt-7 grid gap-5">
              <AxisTable axes={coreAxes} label="11 core axes · what kind of society you favor" />
              <AxisTable axes={facetAxes} label="7 style facets · how politics should be conducted" />
            </div>
          </section>

          <section id="bank">
            <SectionHeading number="02" kicker="Question bank" title="Principles first. Then the bill arrives." />
            <p className="text-lg leading-relaxed">
              The current v2.2 bank contains <strong>{totalQuestions} active items</strong>: {conceptualQuestions} conceptual and {appliedQuestions} applied.
              The two registers are intentional, because agreement with a principle and willingness to accept its consequences are different evidence.
            </p>
            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="text-sm font-black text-blue-700">CONCEPTUAL</div>
                <h3 className="mt-2 text-xl font-bold text-slate-950">What should be true?</h3>
                <p className="mt-3 leading-relaxed text-slate-600">Abstract propositions establish your ideals and carry a base weight of 1.00.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="text-sm font-black text-amber-700">APPLIED</div>
                <h3 className="mt-2 text-xl font-bold text-slate-950">What would you actually choose?</h3>
                <p className="mt-3 leading-relaxed text-slate-600">Concrete scenarios introduce costs and competing claims. Depending on the item layer, they carry weight 1.15 or 1.25.</p>
              </div>
            </div>
            <p className="mt-6 leading-relaxed">
              Every item pairs its technical proposition with an “In other words” restatement. Many applied items also display
              an explicit “Assume that” premise, keeping the intended factual setup visible rather than hiding it in a tooltip.
              The v2.2 expansion adds 50 neutrally worded, overtly contentious items across subjects such as abortion, firearms,
              immigration, economic systems, gender identity, capital punishment, and nuclear force. These are tagged as a separate
              controversy-stress layer so their performance can be audited rather than blended invisibly into the bank.
            </p>
            <p className="mt-4 leading-relaxed">
              Primary items are balanced toward both poles within every axis to reduce agreement bias. The bank also carries semantic
              metadata for policy domain, latent conflict, actor level, and policy instrument, supporting content and coverage audits.
            </p>

            {distribution && (
              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <h3 className="mb-1 text-xl font-bold text-slate-950">The live bank, not a hand-maintained graphic</h3>
                <p className="mb-6 text-sm text-slate-500">These counts are read from the active database and refreshed periodically.</p>
                <QuestionDistribution data={distribution} variant="light" />
              </div>
            )}
          </section>

          <section id="experience">
            <SectionHeading number="03" kicker="Response design" title="Uncertainty is not fake centrism." />
            <p className="text-lg leading-relaxed">
              Responses use a five-point agree–disagree scale from −2 to +2, plus a separate “Not sure / need more information” option.
              A numeric zero means you understood the proposition and are genuinely balanced; it remains in the score denominator.
              “Not sure” is stored as null and excluded from both numerator and denominator, lowering the reported coverage for that axis.
            </p>
            <ul className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <li><strong className="text-slate-950">Order:</strong> a session-seeded shuffle is reproducible and actively spaces same-axis items apart.</li>
              <li><strong className="text-slate-950">Pacing:</strong> there is no timer, and progress saves to local storage after every answer.</li>
              <li><strong className="text-slate-950">Passing:</strong> “Skip” moves ahead temporarily; you must return and record an answer—including “Not sure”—before submission.</li>
              <li><strong className="text-slate-950">Version safety:</strong> a saved draft is only resumed against the same question-bank version.</li>
            </ul>
          </section>

          <section id="scoring">
            <SectionHeading number="04" kicker="Scoring" title="Weighted evidence, normalized by what you answered." />
            <div className="rounded-2xl bg-slate-950 p-6 text-center font-mono text-sm text-slate-200 sm:text-base">
              axis score = Σ(response × direction × effective weight) ÷ (2 × Σ effective weight)
            </div>
            <p className="mt-6 leading-relaxed">
              The result is normalized to −1…+1 and displayed as a percentage. A question&rsquo;s primary link always receives the item&rsquo;s
              full weight. Some items also have bounded secondary links to related axes; all secondary weight from one question is capped
              at half that question&rsquo;s own weight, so cross-loadings cannot overpower the construct the item was written to measure.
            </p>
            <p className="mt-4 leading-relaxed">
              Scores are calculated three ways: conceptual only, applied only, and combined. Per-axis coverage records how much available
              primary weight received a numeric answer. Coverage below 50%, or fewer than eight numeric primary responses, is marked insufficient;
              higher bands are labeled low, moderate, or high by explicit thresholds in the scoring code.
            </p>
            <p className="mt-4 leading-relaxed">
              The principles/practice alignment rating compares the conceptual and applied score on every adequately covered shared dimension.
              It converts their root-mean-square gap to a 0&ndash;100 scale, where identical profiles score 100 and a complete pole reversal everywhere
              scores 0. Squaring each gap before averaging gives a large local divergence more influence, so it cannot vanish among many small
              differences. A single 0.50 gap caps the result below &ldquo;Highly aligned,&rdquo; while a 0.75 gap caps it below &ldquo;Broadly aligned.&rdquo;
              The overall rating is withheld unless at least 12 dimensions have 50% coverage in both registers, and near-neutral profiles are
              left unrated because proximity to zero is not evidence of a stable alignment.
            </p>
          </section>

          <section id="tensions">
            <SectionHeading number="05" kicker="The distinctive part" title="What wins when both values cannot?" />
            <p className="text-lg leading-relaxed">
              The bank includes <strong>{tradeoffScenarios} deliberate tradeoff scenarios</strong> covering {tensionGroups} mirrored value-tension groups.
              Each has a primary axis link and a separate tradeoff link to a competing value. The primary link contributes normally to its designated
              axis; the tradeoff link does not cross-score the competing axis. Instead, it feeds the tension analyzer.
            </p>
            <div className="mt-7 space-y-4">
              {[
                ['Count the wins', 'Each numeric response records which named value won that scenario and how strongly. Neutral responses count as answered but do not award a win.'],
                ['Look for a pattern', 'Across related scenarios, the analyzer classifies the result as a consistent priority, context-dependent, or balanced. Confidence depends on how many probes were answered.'],
                ['Compare ideals with choices', 'Conceptual support is sign-adjusted for each value. The system can flag a genuine dilemma, or a case where the more strongly professed value repeatedly loses in practice.'],
              ].map(([title, copy]) => (
                <div key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{copy}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-sm leading-relaxed text-slate-500">
              A tension is reported only when at least two relevant probes were answered. Fewer than three is low confidence, three or four is medium,
              and five or more is high. “Contradiction” is a rule-based signal for reflection, not a diagnosis of hypocrisy.
            </p>
          </section>

          <section id="archetypes" className="space-y-4">
            <div id="expanded"><SectionHeading number="06" kicker="Interpretation" title="How political types fit" /></div>
            <p>Explore 120 editorial profiles in 20 families, alongside 50 tendencies. These are illustrative combinations, including hybrid views. We compare current and saved v2 answers using the same model. Earlier saved matches remain available separately. <a className="underline" href="/results/sample/types">See a sample</a></p>
            <p>People matches use shared questions separately. Opposition requires explicit opposite sides. Each eligible dimension contributes (opposite answers + 1) divided by (directional pairs + 2), averaged across dimensions. Neutral answers are excluded. The results show the original counts alongside the adjusted score.</p>
            <h3 className="text-xl font-semibold">Adjusted hybrid and close calls</h3>
            <p>The raw model scores each eligible match on a 100-point scale. Even unrelated positions can resemble one of 120 profiles. To set reference points, we simulated 30,000 profiles with 18 independent dimensions, each averaging four uniform draws from -1 to +1. We recorded the highest qualifying raw score, or zero for no match. A separate run of 30,000 gave similar results.</p>
            <p>We linearly interpolate between four raw-to-adjusted score pairs. Zero stays zero, 72.5 becomes 50 (the median winning score), 85.1 becomes 75 (the 95th percentile), and 100 stays 100. Eligibility and rank order stay fixed. These are synthetic benchmarks, not population percentiles or probabilities. The original five-point close-call rule applies on the adjusted scale.</p>
            <p>To check stability we shift each eligible dimension up and down by 15% of overall intensity, capped at five points, skipping moves outside the scale. We rescore all types and report how often the same leader remains. An unchanged rank can still be a close call. The waveform shades the dimensions compared for the selected type. Unshaded positions contribute no fit weight. Overall intensity and response evidence are checked across qualified dimensions before ranking. Its target line marks the reference levels, with a shaded interval for required middle positions.</p>
            <h3 className="text-xl font-semibold">Raw hybrid comparison</h3>
            <p>The hybrid combines weighted cosine similarity (40%), direction (20%), target ranges (20%), defining traits (15%) and intensity similarity (5%). Each component scores from zero to one. The resulting index measures resemblance, not membership probability.</p>
            <p>We use at least 12 qualified dimensions, eight measured profile traits and 75% of the defined weight. Defining traits must be measured. We compare the root mean square (RMS) of the signed scores with the target RMS. Range, direction and defining-trait comparisons use scores scaled to the target RMS. The original numbers remain visible. Only the intensity term directly rewards a similar amplitude.</p>
            <p>At least two defining directions must reach 35% of overall RMS. A defining position opposed by more than 25% of overall RMS rules out the match. A required middle position must be within 25 points of zero and within 1.25 times overall RMS. Inside that interval it contributes zero displacement. We suppress raw scores below 60 and flag leaders within five points. Overall RMS below 1.5 points is treated as flat.</p>
            <p>For questionnaires, we also check whether repeated answers point in consistent directions. Within each dimension, divide the squared sum of keyed contributions by the sum of their squares. Count zero energy as zero, cap each ratio at six and require a mean of 2.25 across qualified dimensions. Constant responses are excluded. We adjust trait weights for coverage and consistency. Evidence bands are limited below three, moderate from three and high from four. These are experimental indicators, not statistical confidence levels.</p>
            <p>The slider shrinks the completed profile with evidence held constant. The questionnaire trials separately simulate 100 runs per fictional voter at each level. They scale preferences before rounding to five choices, with small random variation and 5% skipped in expectation. A strong resemblance on a faint illustration does not establish that real answers would support that label.</p>
            <p>Agreement means leaning the same way or meeting a required middle range. Opposing directions count as disagreements. We list neutral responses, missing evidence and dimensions outside the definition separately. Undefined traits carry no direct weight. A strong fit starts at 75 adjusted points.</p>
            <p>Tendencies include both poles of the 18 dimensions and 14 combinations. The weaker component sets the strength of a pair. A combination gets a ten-point preference in ordering only. Each dimension appears once in the selected tendencies. We show up to six at 30 points or above, raising the threshold to 50 when the overall root mean square is below 22. These experimental cutoffs have only been tested on synthetic responses.</p>
            {[...new Set(POLITICAL_PROFILES.map(t=>t.family))].map(family=><details key={family}>
              <summary className="cursor-pointer font-semibold">{family}</summary>
              {POLITICAL_PROFILES.filter(t=>t.family===family).map(t=><div key={t.id} className="my-4 border-t pt-3">
                <a className="underline font-semibold" href={"/archetypes/"+t.id}>{t.name}</a><p>{t.description}</p>
                {[1,.5,.25].map(w=><p key={w} className="text-sm mt-1"><b>{w===1?'Defining':w===.5?'Supporting':'Context'}</b> &middot; {t.components.filter(c=>c.weight===w).map(c=>c.direction===0?AXES[c.axis].name+' (middle)':c.direction>0?AXES[c.axis].pole_positive:AXES[c.axis].pole_negative).join(', ')}</p>)}
                {t.sources.map(k=><a className="block underline text-sm" key={k} href={references[k].url}>{references[k].title}</a>)}
              </div>)}
            </details>)}
            <details><summary className="cursor-pointer font-semibold">All 50 tendencies</summary>
              {TENDENCIES.map(t=><p key={t.name} className="my-2 text-sm"><b>{t.name}</b> &middot; {t.axes.map(([id,d])=>d>0?AXES[id].pole_positive:AXES[id].pole_negative).join(' + ')}</p>)}
            </details>
          </section>
          {aiAnalysisEnabled && (
            <section id="ai-analysis">
              <SectionHeading number="07" kicker="Feature-flagged & opt-in" title="AI may interpret the evidence. It never creates the score." />
              <p className="text-lg leading-relaxed">
                When the optional AI-analysis feature is enabled, a respondent can explicitly consent to send their anonymous result data
                and any context they choose to add to the configured third-party AI provider. The model receives a structured evidence bundle:
                deterministic axis scores, coverage, conceptual–applied gaps, tradeoff signals, topic signals, question text, responses, and evidence IDs.
                It does not calculate, alter, or replace the Polyaxis scores.
              </p>
              <p className="mt-4 leading-relaxed">
                Provider output must match a strict versioned schema and pass a second evidence validator. Serious claims require linked question,
                axis, or tradeoff evidence; stronger labels face higher evidence thresholds. A failed output gets one constrained repair attempt and is
                rejected if it still cannot be verified. Respondents can optionally answer clarifying questions to create a separately stored refined
                interpretation without overwriting the original.
              </p>
              <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 p-6 text-violet-950">
                <p className="font-bold">Important boundary</p>
                <p className="mt-2 leading-relaxed text-violet-900/80">
                  Evidence-linked is not the same as infallible. AI interpretations can be blunt, mistaken, or overconfident, and optional free-text context
                  may be reflected indirectly in the report. The consent screen states both limits before any provider request is made.
                </p>
              </div>
            </section>
          )}

          <section id="validation">
            <SectionHeading number={aiAnalysisEnabled ? '08' : '07'} kicker="Quality control" title="The instrument can be challenged with data." />
            <p className="text-lg leading-relaxed">
              The repository includes an administrator validation console that computes item response rates, item–rest discrimination,
              per-axis Cronbach&rsquo;s alpha, and inter-axis correlations from stored response sets. Those diagnostics make weak, redundant,
              or cross-loading items visible for revision. The bank also has versioned migrations and documented content, balance, and conflict-coverage audits.
            </p>
            <p className="mt-4 leading-relaxed">
              These facilities are infrastructure for validation, not proof that validation is finished. Reliability estimates are unstable at small samples,
              correlation does not establish construct validity, and item revisions can change the meaning of a score. That is why submitted results retain their bank version.
            </p>
          </section>

          <section id="limits">
            <SectionHeading number={aiAnalysisEnabled ? '09' : '08'} kicker="Honest limits" title="A rigorous model is still a model." />
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Self-report', 'Polyaxis measures considered answers in this setting, not observed political behavior.'],
                ['No population norms yet', 'Scores are positions on this instrument—not percentiles against a representative public sample.'],
                ['Scenario locality', 'Some institutional assumptions fit certain countries and political systems better than others.'],
                ['Finite constructs', 'Eighteen dimensions preserve far more structure than four quadrants, but they still compress a political mind.'],
              ].map(([title, copy]) => (
                <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{copy}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <h3 className="text-lg font-bold text-emerald-950">Privacy and persistence</h3>
              <p className="mt-2 leading-relaxed text-emerald-900/80">
                You do not need an account to take the evaluation. Draft progress stays in this browser&rsquo;s local storage. On submission,
                the app stores your responses and computed results under a randomly generated session ID so the results page can be revisited and shared.
                If you choose to create or use an account, that result can be linked to your profile for history across devices.
              </p>
            </div>
          </section>

          <div className="mt-16 rounded-3xl bg-slate-950 p-8 text-center text-white sm:p-12">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-300">Method inspected?</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">Now put your own politics through it.</h2>
            <p className="mx-auto mt-4 max-w-xl text-slate-400">{totalQuestions} questions. No timer. Your contradictions included.</p>
            <Link href="/survey" className="mt-7 inline-block rounded-xl bg-blue-500 px-8 py-4 font-bold text-white transition hover:bg-blue-400">
              Start the evaluation <span aria-hidden="true">→</span>
            </Link>
          </div>
        </article>
      </div>
    </main>
  )
}
