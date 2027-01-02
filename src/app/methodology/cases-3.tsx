// The methodology of one edition. page.tsx shows the one that is current.
import type { ReactNode } from 'react'
import Link from 'next/link'
import 'katex/dist/katex.min.css'
import catalogJson from '@/lib/d8/cases-3-catalog.json'
import { names } from '@/lib/d8/cases-3-profiles'
import stancesJson from '@/lib/d8/cases-3-stances.json'
import type { Stances } from '@/lib/d8/catalogs'
import readingsJson from '../d8/readings-cases-3.json'
import matching from '../d8/reconcile-cases-3.json'
import { Eq, M } from './math'
import { example, type Line } from './example'
import './methodology.css'

const catalog = catalogJson as unknown as { rules: Record<string, Record<string, { role: string; kind?: string }>> }
const readings = readingsJson as unknown as {
  bands: Record<string, { k: 'o' | 'c' }>; kinds: Record<string, string>; cases: unknown[]; prompts: { kind: string }[]; first: number
  chromosomes: { name: string; regions: { bands: string[] }[] }[]
}
const visible = readings.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
const ordered = visible.filter(id => readings.bands[id].k === 'o').length
const claims = Object.values(catalog.rules).flatMap(r => Object.values(r))
const usual = claims.filter(c => c.kind === 'application').length
const roles = (role: string) => claims.filter(c => c.role === role).length
const prompts = (kind: string) => readings.prompts.filter(p => p.kind === kind).length
const plain = (name: string) => name.replace(/ \([A-Z]{2}\)$/, '')
const KINDS: [string, string][] = [
  ['Political tradition', 'Political traditions'], ['Political tendency', 'Political tendencies'], ['Governing arrangement', 'Governing arrangements'],
  ['Philosophical position', 'Philosophical positions'], ['Economic system', 'Economic systems'], ['Specific finding', 'Specific finding'],
]
const byKind = KINDS.map(([kind, label]) => ({ label, names: Object.entries(readings.kinds).filter(([, k]) => k === kind).map(([id]) => plain(names[id])).sort() }))

const stances = stancesJson as unknown as Stances
/** The stances or findings of one kind in alphabetical order, with the two sides of a pair on one line. */
function sides(kind: string): { id: string; text: string; label?: string }[] {
  const ids = Object.keys(stances.names).filter(id => stances.kinds[id] === kind).sort((a, b) => stances.names[a].localeCompare(stances.names[b])), done = new Set<string>()
  return ids.flatMap(id => {
    if (done.has(id)) return []
    const pair = stances.pairs[id], other = pair?.with
    if (other) done.add(other)
    const word = pair?.label ? 'beside' : other && stances.names[other] ? 'and' : 'opposite the profile'
    return [{ id, text: stances.names[id] + (other ? ` ${word} ${stances.names[other] ?? plain(names[other])}` : ''), label: pair?.label && `${stances.names[id]} ${pair.label.startsWith('differs') ? '' : 'is '}${pair.label}.` }]
  })
}

const SECTIONS: [string, string][] = [
  ['overview', 'Overview'], ['questions', 'Questions and routing'], ['bands', 'From answers to bands'], ['profiles', 'What a profile is'],
  ['claims', 'Testing one claim'], ['weights', 'Counting and weighing'], ['fit', 'What a tradition also needs'], ['conflicts', 'Defining beliefs, one by one'],
  ['grades', 'From numbers to a grade'], ['specific', 'Rules for specific profiles'], ['across', 'Looking across profiles'], ['stances', 'Issue stances and personal beliefs'], ['example', 'A worked example'], ['balance', 'Strength of agreement'],
  ['comparison', 'Comparing two people'], ['tensions', 'Tensions'], ['updates', 'Updating a survey'], ['privacy', 'Privacy and earlier results'], ['limits', 'Checks and limits'],
]
const Part = ({ id, children }: { id: string; children: ReactNode }) => {
  const n = SECTIONS.findIndex(s => s[0] === id)
  return <section id={id} aria-labelledby={id + '-h'}><h2 id={id + '-h'}><span>{n + 1}</span>{SECTIONS[n][1]}</h2>{children}</section>
}
const pct = (x: number) => Math.round(x * 100) + '%'
const num = (x: number) => String(x).replace('-', '−')

function Claims({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <div className="scroll">
      <table>
        <caption>{title}</caption>
        <thead><tr><th scope="col">Claim</th><th scope="col">Question and sample answer</th><th scope="col">Weight</th><th scope="col">Result</th></tr></thead>
        <tbody>{lines.map(x => (
          <tr key={x.id}>
            <th scope="row">{x.claim}</th><td>{x.answers.length ? x.answers.map(a => <p key={a.question}>{a.question} <b>{a.answer}.</b></p>) : 'Not settled by the answers.'}</td><td data-label="Weight">{x.grade === 1 ? '1' : '½'}</td>
            <td className={x.verdict === 1 ? 'yes' : x.verdict === 0 ? 'no' : 'open'}>{x.verdict === 1 ? 'Supported' : x.verdict === 0 ? 'Opposed' : 'Open'}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

/** One fit on its scale, with the cutoffs it has to clear. */
function Gauge({ label, value, marks }: { label: string; value: number; marks: [number, string][] }) {
  return (
    <div className="gauge">
      <p><b>{label}</b> {pct(value)}</p>
      <div className="bar" aria-hidden="true"><i style={{ width: pct(value) }} />{marks.map(([at]) => <u key={at} style={{ left: pct(at) }} />)}</div>
      <ul>{marks.map(([at, name]) => <li key={at} className={value >= at ? 'met' : undefined}>{name} {pct(at)}{value >= at ? ', cleared' : ', missed'}</li>)}</ul>
    </div>
  )
}

export default function Methodology({ label }: { label: string }) {
  const { core, typical } = example
  return (
    <main className="paper meth">
      <header>
        <p className="paper-kicker">Scoring rules for {label}</p>
        <h1>Methodology</h1>
        <p className="lead">Polyaxis does two separate things with your answers. It draws each belief as its own band, and it tests your answers against the defining beliefs of {Object.keys(names).length} political profiles. It also covers positions on single issues, such as guns, immigration and trade. This page sets out the rules and the arithmetic for both.</p>
      </header>
      <div className="cols">
        <nav aria-label="On this page"><ol>{SECTIONS.map(([id, label]) => <li key={id}><a href={'#' + id}>{label}</a></li>)}</ol></nav>
        <article>

          <Part id="overview">
            <div className="flow" role="img" aria-label="Your answers feed two separate paths. One sets the bands, which are used for the genome and for comparing people. The other tests claims, counts the defining beliefs you support, and then gives each profile a grade.">
              <b>Your answers</b>
              <div><span>Position on each band</span><span>Belief genome</span><span>Comparison with another person</span></div>
              <div><span>Claims supported or opposed</span><span>Defining beliefs counted</span><span>Grade for each profile</span></div>
            </div>
            <p>The two paths never mix. A profile’s grade comes from your answers directly, so the color of a band and the number of bands you share with someone have no effect on it. There is no overall left–right score and no average across beliefs.</p>
          </Part>

          <Part id="questions">
            <p>Allow about 90 minutes. This is a reading estimate; completion times for this edition have yet to be measured. You can return to a saved draft from your history in the same browser or account. Several decisions may share a screen, and earlier answers can open follow-ups. If you revise an answer, follow-ups that no longer apply are removed before scoring. Your draft sets those answers aside in case you change the first one back. They are never scored or shown in your result.</p>
            <p>Questions on one topic come together in a short module, and the order of the modules varies from person to person. Your draft keeps the order it was given, including which case comes first in each pair, and a question always comes after the ones it depends on.</p>
            <p>In paired cases you see two situations together and can keep or change your first answer. That records a distinction you chose to draw after seeing the contrast. In a grid, each row is a separate answer. Connected choices such as less, equal and more are alternatives on one range, and only steps marked “Also” include the earlier ones.</p>
            <p>A skipped, unsure or unasked question is missing evidence. It never counts for or against a belief.</p>
          </Part>

          <Part id="bands">
            <p>The genome has {readings.chromosomes.length} chromosomes, one for each subject, holding {visible.length} visible bands. Another {Object.keys(readings.bands).length - visible.length} readings appear only in the details. <b>Each reading is decided by one question.</b> Keeping a handgun at home and carrying one in public are separate bands because they are separate questions.</p>
            <p>{ordered} of the visible bands are ordered: they run between two opposite answers. A fixed table gives each answer choice <M>c</M> a position <M>{'m_b(c)'}</M> between −100 and +100. Your position on band <M>b</M> is</p>
            <Eq>{String.raw`x_b=\frac{1}{|A_b|}\sum_{c\in A_b} m_b(c)`}</Eq>
            <p>where <M>A_b</M> is the set of choices you picked on that band’s question. Most questions allow one choice, so this is usually a lookup. If you picked several, they count equally. If any of them has no place on the scale, the band is left off the scale. On agreement questions, strong agreement is +100, agreement +50, disagreement −50 and strong disagreement −100. A neutral answer leaves the band blank and is labeled neutral.</p>
            <p>The other {visible.length - ordered} bands are named. They keep the exact choice or choices you made, and their shades imply no ranking.</p>
            <p>Color shows the same number twice. Hue moves through four fixed colors from −100 to +100, and color strength grows with distance from the middle:</p>
            <Eq>{String.raw`w(x)=0.16+0.84\left(\frac{|x|}{100}\right)^{0.85}`}</Eq>
            <p>The sign only says which of the two printed answers you are nearer to. Teal on one band and teal on another need not point the same political way.</p>
          </Part>

          <Part id="profiles">
            <p>A profile is a list of claims: short statements of belief that define or usually accompany a tradition, a tendency or a form of government. The published catalog has {claims.length} claims across {Object.keys(names).length} profiles, in three roles.</p>
            <ul className="stats">
              <li><b>{roles('Core')}</b><span>Core</span>Beliefs that define the profile</li>
              <li><b>{roles('Typical')}</b><span>Typical</span>Beliefs that usually come with it</li>
              <li><b>{roles('Contradictory')}</b><span>Contradictory</span>Beliefs that conflict with it</li>
            </ul>
            <details><summary>All {Object.keys(names).length} profiles</summary>
              {byKind.map(k => <p key={k.label}><b>{k.label} ({k.names.length}).</b> {k.names.join(', ')}.</p>)}
            </details>
            <p>The profiles overlap, and many answer different questions. One is about who should own firms, another about how punishment works. So each is graded on its own, and you can match several or none.</p>
          </Part>

          <Part id="claims">
            <p>Every claim <M>i</M> carries two logical conditions on your answers, one that supports it and one that opposes it. Each condition is a list of alternatives, and each alternative can require several answers together:</p>
            <Eq>{String.raw`S_i=\bigvee_{g}\ \bigwedge_{(q,V)\in g}\big[A_q\cap V\neq\varnothing\big]`}</Eq>
            <p>In words: at least one alternative <M>g</M> is met in full, where “met” means your answer to each question <M>q</M> in it is among the accepted answers <M>V</M>. The opposing condition <M>O_i</M> has the same form. Together they give the claim a value:</p>
            <Eq>{String.raw`v_i=\begin{cases}1 & S_i \text{ holds and } O_i \text{ does not}\\ \tfrac12 & \text{both hold}\\ 0 & O_i \text{ holds and } S_i \text{ does not}\\ \text{open} & \text{neither holds}\end{cases}`}</Eq>
            <p>An open claim is never read as opposition. No claim is an average of several answers. Where a belief depends on two or more cases together, such as holding leaders you like and leaders you dislike to the same limits, one alternative names all of those answers.</p>
          </Part>

          <Part id="weights">
            <p><b>Defining beliefs are counted, not weighed.</b> The {roles('Core')} irreducible beliefs, which the published list calls Core, are each supported, opposed, answered both ways or open. Each counts as one, however many questions bear on it. Claims that state one belief in two ways are also counted once. There is no average, so strong support for one cannot make up for opposing another.</p>
            <p><b>Only common beliefs are weighed.</b> These are the views that often go with a tradition but do not define it. Each has a weight <M>g_i</M>: 1 when the questions test it fully and ½ when they test only part of it. The weights matter only for political traditions, in the test described in the next section.</p>
            <p>{usual} of the Typical claims are usual cases, which most holders accept. They are not weighed either. They are checked one by one, as described under “Defining beliefs, one by one.”</p>
          </Part>

          <Part id="fit">
            <p>A political tradition must also have enough of its common beliefs. Other profiles skip this test. There are three conditions, and all must be met.</p>
            <p><b>Enough of them supported.</b> Add the weights of the common beliefs you support and divide by the number <M>n</M> of common beliefs the survey asked you about. It asked you about one if it showed you every question for at least one way to support it, even if you skipped them. The result must be at least 25%:</p>
            <Eq>{String.raw`\kappa=\frac{1}{n}\sum_{i\,:\,v_i=1} g_i`}</Eq>
            <p><b>Mostly in favor.</b> Of the common beliefs you settled, at least 60% of the weight must be in favor. A question that already spoke for or against a defining belief or a usual case is left out here, so one answer is not used twice. Each belief’s weight is split evenly over the questions <M>Q_i</M> left to it, and no question carries more than one unit:</p>
            <Eq>{String.raw`m_{iq}=\frac{g_i/|Q_i|}{\max\!\big(1,\ \sum_{j} g_j/|Q_j|\big)}`}{String.raw`\text{fit}=\frac{\sum_{i,q} m_{iq}\,v_i}{\sum_{i,q} m_{iq}}`}</Eq>
            <p>The sum under <M>m</M> runs over the beliefs that use question <M>q</M>. A belief you answered both ways counts as half in favor. An open one is left out.</p>
            <p><b>More than the definition.</b> The common beliefs you support must rest on at least two questions beyond those left out above.</p>
          </Part>

          <Part id="conflicts">
            <p>The scorer looks at each defining belief and each usual case by itself:</p>
            <ul>
              <li><b>Irreducible beliefs.</b> Nobody who rejects one could hold the view. If you reject one, or answer both ways on it, the profile is not a match. If you leave some open, you must support more than you leave open, and the match is qualified at most.</li>
              <li><b>Usual cases.</b> Most holders accept them, but some do not. If you support every irreducible belief but reject a usual case, or answer both ways on it, the match is qualified. If an irreducible belief is open as well, there is no match.</li>
              <li><b>Contradictory beliefs.</b> The view rejects these. Holding one has the same effect as rejecting a usual case: qualified if every irreducible belief is supported, and no match if one is open.</li>
            </ul>
          </Part>

          <Part id="grades">
            <p>Every profile has to meet its definition. Broad traditions also have to pass the test on common beliefs. The other profiles are narrower and do not.</p>
            <div className="scroll">
              <table>
                <caption>What a match needs</caption>
                <thead><tr><th scope="col">Step</th><th scope="col">Political traditions</th><th scope="col">Other profiles</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Any match</th><td data-label="Traditions">No irreducible belief rejected or answered both ways, and more of them supported than left open. If any is open, no usual case rejected and no contradictory belief held. Also 25% of the common beliefs you were asked about supported, 60% of the settled ones in favor, and support from at least two further questions.</td><td data-label="Other profiles">No irreducible belief rejected or answered both ways, and more of them supported than left open. If any is open, no usual case rejected and no contradictory belief held.</td></tr>
                  <tr><th scope="row">Full, not qualified</th><td data-label="Traditions">Every irreducible belief supported, no usual case rejected, no contradictory belief held, and at least three separate answers behind the match. The step across profiles, below, must not lower it.</td><td data-label="Other profiles">The same.</td></tr>
                </tbody>
              </table>
            </div>
            <p><b>What counts toward the 25%.</b> Only common beliefs you support, out of those you were asked about. Questions the survey never showed you do not count against a match. In earlier editions a common belief you opposed also counted as settled, so disagreeing with a tradition could help it clear this cutoff. Results saved in those editions keep the grade they were given.</p>
            <p>Each profile gets one of these:</p>
            <dl>
              <dt>Full match</dt><dd>Your answers support every defining belief, the match rests on at least three separate answers, and nothing limits it.</dd>
              <dt>Qualified match</dt><dd>Established with a limit, which is written on the card.</dd>
              <dt>Narrow finding</dt><dd>A specific commitment is established, without the wider profile.</dd>
              <dt>Shared beliefs only</dt><dd>You support part of it. The profile as a whole is not established.</dd>
              <dt>Not a match</dt><dd>Nothing in it is established, or your answers conflict with it.</dd>
            <dt>In conflict</dt><dd>Your answers fit this profile and another that contradicts it. Neither is counted as a match.</dd>
              <dt>Not enough answers</dt><dd>Too few of its defining beliefs are settled to compare.</dd>
            </dl>
            <p>Below a match there is one question: do you support more of the profile’s irreducible beliefs than you oppose? If so, you share beliefs with it. If not, it is not a match. Rejecting ancestry as a basis for belonging also rules out ethnic nationalism.</p>
            <p>A grade is not a probability, and Polyaxis does not rank profiles by fit.</p>
          </Part>

          <Part id="specific">
            <p>Earlier editions had written exceptions for most profiles. This edition has almost none. What a profile needs is in its list of beliefs, and what rules it out or limits it is in the lists described below.</p>
            <ul>
              <li><b>Racism, explicit claims.</b> This finding needs a direct answer that some racial groups are worth more than others, or that voting rights should depend on race. No other question can show it.</li>
              <li><b>National Socialism.</b> This profile needs the three defining beliefs of fascism, nationhood by ancestry, and the belief that some racial groups are worth more than others. If the racial belief is open, there is no match, not even a qualified one. The profile does not have to pass the test on common beliefs. Historical National Socialism centered on antisemitism, and the survey has no question about it.</li>
              <li><b>Immigration.</b> Views on the amount of immigration are never enough for the radical right.</li>
            </ul>
          </Part>

          <Part id="across">
            <p>Grading each profile alone can miss an answer that rules it out. It can also match you with two profiles that contradict each other. So one last step looks at all of them together. It can lower a grade, never raise one, and the card shows which of your answers it used.</p>
            <ul>
              <li><b>Answers that rule a profile out.</b> Some answers contradict what defines a profile, however well the rest fits. For example, someone who would give government no powers at all cannot match one-party government. The grade becomes “shared beliefs only.” {Object.keys(matching.blocks).length} profiles have a list like this.</li>
              <li><b>Answers that limit it.</b> Others fit a profile badly without ruling it out. A full match then becomes a qualified one.</li>
              <li><b>Every defining belief.</b> A defining belief is one that nobody who rejects it could hold the view. A full match needs all of them. If one is open because you skipped its question, took no side or never saw it, the most the profile can be is a qualified match. The card names the open belief and the question that would settle it.</li>
              <li><b>At least three answers.</b> Some views come down to one or two beliefs. So a full match must also rest on three separate answers. Beliefs and cases that most holders accept count toward the three. If you disagree with one of those, the match is qualified and the card names it. Leaving one open costs nothing. Where the survey asks fewer than three questions about a view, it stops at a qualified match.</li>
              <li><b>Questions that decide it.</b> Some full matches also need one of a few named answers to a particular question. With any other answer, or none, the match stays qualified.</li>
              <li><b>Contradictory pairs.</b> We list {matching.incompatible.length} pairs of profiles that contradict each other. If your answers fit both equally well, fully or with a qualification, neither is counted as a match. Both appear below your matches, under “In conflict.” Each card names the other profile, shows the answers involved and gives a question that could settle it. If one is a full match and the other only a qualified one, the full match stays and the other moves.</li>
              <li><b>Findings.</b> Two results are never matches, because few people hold them as a view: explicit racism and electoral autocracy. They can only show as a narrow finding.</li>
              <li><b>Mixes.</b> Three pairs are real combinations, not contradictions, such as wanting voters to decide some national laws and elected representatives to make the rest. If you would fully match both, both are shown as qualified matches with a sentence about the mix.</li>
            </ul>
            <p>Questions you skipped, never saw, or answered “unsure” or “neutral” never rule a profile out. The most a missing answer can do here is keep a match at qualified. No answer against a profile can improve its grade.</p>
            <p><b>Empty boxes.</b> A box you left empty almost never counts. It counts as a no only on a few questions that ask you to choose everything that applies, such as what government should guarantee a family, and only if you ticked at least one real choice and not “something else.” On those questions it can count against a view whose holders would tick that box.</p>
          </Part>

          <Part id="stances">
            <p>An issue stance is a position on one issue, such as guns, trade or immigration. It is not an ideology, so the results page shows stances in a group of their own, after the profiles. Opposed stances are shown side by side.</p>
            <ul>
              <li><b>Grades.</b> A stance is graded like a profile that is not a political tradition, with the same words. Every irreducible belief must be supported for a full match. Beliefs that merely often go with a stance are shown on its card and never change its grade.</li>
              <li><b>Contradictions.</b> {stances.incompatible.length} more pairs contradict each other, either two stances or a stance and a profile. A pair is listed only if no set of answers could fully match both. Here only a stance can be lowered. A stance never changes the grade of a profile.</li>
              <li><b>Findings.</b> Some positions come down to a single statement. Those have no grade. They appear as narrow findings when your answers say them directly.</li>
            </ul>
            <p><b>Personal beliefs</b> are profiles about things outside politics: faith, spirits, strange reports, official accounts and science. They are graded and paired by the same rules as the stances, and the results page lists them among the profiles. None of them can change the grade of a political profile, and no answer about prayer, spirits or miracles counts toward the ones about official accounts or science.</p>
            <details><summary>All personal beliefs</summary><ul>{sides('Personal belief').map(x => <li key={x.id}>{x.text}.</li>)}</ul></details>
            <details><summary>All issue stances</summary><ul>{sides('Issue stance').map(x => <li key={x.id}>{x.text}{x.label ? <>. <small>{x.label}</small></> : '.'}</li>)}</ul></details>
            <details><summary>Findings on single issues</summary><ul>{sides('Specific finding').map(x => <li key={x.id}>{x.text}{x.label ? <>. <small>{x.label}</small></> : '.'}</li>)}</ul></details>
          </Part>

          <Part id="example">
            <p>This is minarchism, scored for the fictional person on the <Link href="/sample">sample profile</Link>. The tables come from that person’s saved record. It is from an earlier edition, which worked differently: it gave core claims a weighted fit and coverage too, and counted opposed typical claims toward coverage. This edition counts the defining beliefs instead. The 60% test on typical claims is still used.</p>
            <Claims title="Core claims" lines={core.lines} />
            <Eq>{String.raw`C=\frac{${core.support}}{${core.mass}}=${Math.round(core.fit * 100)}\%`}{String.raw`\kappa_C=\frac{${core.mass}}{${core.count}}=${Math.round(core.coverage * 100)}\%`}</Eq>
            <Claims title="Typical claims" lines={typical.lines} />
            <Eq>{String.raw`T=\frac{${typical.support}}{${typical.mass}}=${Math.round(typical.fit * 100)}\%`}{String.raw`\kappa_T=\frac{${typical.mass}}{${typical.count}}=${Math.round(typical.coverage * 100)}\%`}</Eq>
            <div className="gauges">
              <Gauge label="Core fit" value={core.fit} marks={[]} />
              <Gauge label="Typical fit" value={typical.fit} marks={[[.6, 'Needed for a match']]} />
            </div>
            <p>This person meets the whole definition and has no conflicts. But they reject binding courts, want production targets set by government and want income gaps narrowed, so only half of the supporting evidence points toward minarchism. That misses the 60% needed to show a match, no written rule applies, and the grade is <b>shared beliefs only</b>.</p>
          </Part>

          <Part id="balance">
            <p>A grade treats “agree” and “strongly agree” alike: either one supports the claim. The scorer also keeps a signed balance that does separate them. Each piece of evidence gets a value <M>{'e_{iq}'}</M> of ±100, or ±50 for plain agreement or disagreement, positive when it supports the profile. It is weighted by the claim’s weight, split over the questions that decided it:</p>
            <Eq>{String.raw`B=\frac{\sum_{i,q} (g_i/|Q_i|)\,e_{iq}}{\sum_{i,q} g_i/|Q_i|}\in[-100,\,100]`}</Eq>
            <p>In the example, under the earlier edition’s weights, the core balance is {num(example.balance.core)} and the typical balance is {num(example.balance.typical)}. The size of the balance describes the evidence. It does not set a grade.</p>
          </Part>

          <Part id="comparison">
            <p>Two results are compared only when they come from the same survey edition. For each band where both people, <M>P</M> and <M>R</M>, have a position:</p>
            <Eq>{String.raw`d_b=\begin{cases}0 & x_b^P=x_b^R\\ 1 & \text{same side, different strength}\\ 2 & \text{any other difference}\end{cases}`}</Eq>
            <p>Strength counts only on scales that ask for it, such as agree and strongly agree. The headline is two counts: the bands you both answered, and how many of those have <M>d_b</M> above zero. Values of 1 are marked in yellow and values of 2 in red. Skipped, unsure, neutral, unasked and off-scale answers leave the band out of both counts. Named bands agree only when the chosen sets are identical. The counts are not turned into a similarity score.</p>
          </Part>

          <Part id="tensions">
            <p>A tension is a listed pair of questions with listed answers. It is raised when your two answers both fall on the list. There are {readings.cases.length + readings.prompts.length} of them: {readings.cases.length + prompts('principle and case')} set a principle against a concrete case, {prompts('paired cases')} put two similar cases side by side, and the rest look at how far a view goes or what you would trade for it. Your results show {readings.first} at first, with pairs of similar cases before the others. You can ask to see the rest.</p>
            <p>A tension is a reason to look again. Context can explain it, and so can memory, tiredness or the order of the cases. We don’t treat one as proof of a double standard, and it does not lower a grade.</p>
          </Part>

          <Part id="updates">
            <p>A draft keeps its question edition. After you finish it, your private result may offer “Review my survey update” and will say roughly how long it takes. A clarified wording can keep your answer. A new situation, a changed choice or a different decision needs a fresh one. Answers that depend on an earlier question are set aside until the new path reaches them.</p>
            <p>The update is scored whole, as a separate result. The original and its links stay as they were. Across editions, a difference can come from the situation you were asked about as well as from a change in your views.</p>
          </Part>

          <Part id="privacy">
            <p>A link can open a read-only copy of a whole result. A comparison code carries visible positions alone. Each visible position comes from one question, so someone with either may be able to infer nearly every displayed answer. Both last until their owner turns them off, or until an end date they set. Anyone who has already saved an image can keep it. Earlier survey results retain their original scoring.</p>
          </Part>

          <Part id="limits">
            <p><b>What has been checked.</b> For the earlier implementation of this model, all 29,028 profile records from 354 simulated response sets matched the reference scorer. We also rebuilt the equations and cutoffs of that earlier edition (version 08.9) from scratch and compared them with its scorer on 150 random sets of answers. All 12,000 profile calculations agreed on fit, coverage and the initial decision. That comparison has not been repeated for this edition’s rules. These checks show that the software follows the rules. They say nothing about whether the rules are right.</p>
            <p><b>What has not.</b></p>
            <ul>
              <li><b>Accuracy for real people is unknown.</b> There is no study yet of whether people recognize themselves in their grades, or get the same result twice.</li>
              <li><b>The weights and cutoffs are judgments.</b> The values of 1 and ½ and the percentages above were chosen, not estimated from respondent data. We expect to revise them once there is enough of it.</li>
              <li><b>One question decides each band.</b> A misread question moves that band, and there is no second item to average it out.</li>
              <li><b>Only listed contradictions are caught.</b> Two profiles that pull against each other can still both match if their pair is not on our list.</li>
              <li><b>Definitions are contested.</b> Scholars and adherents disagree about what defines many of these traditions, and a different list of claims would give different grades.</li>
              <li><b>The setting is the United States.</b> Many cases assume American institutions.</li>
            </ul>
            <p className="ends"><Link href="/d8/survey">Start the survey</Link><Link href="/sample">See the sample profile</Link><Link href="/archive/reports">Find earlier results</Link></p>
          </Part>
        </article>
      </div>
    </main>
  )
}
