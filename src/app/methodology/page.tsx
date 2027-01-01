import type { ReactNode } from 'react'
import Link from 'next/link'
import { permanentRedirect } from 'next/navigation'
import { page } from '@/lib/seo'
import 'katex/dist/katex.min.css'
import catalogJson from '@/lib/d8/cases-3-catalog.json'
import readingsJson from '../d8/readings-cases-3.json'
import matching from '../d8/reconcile-cases-3.json'
import { Eq, M } from './math'
import { example, type Line } from './example'
import './methodology.css'

export const metadata = page('/methodology', 'How our political test works: scoring and matching | Polyaxis',
  'How Polyaxis turns your answers into 412 positions and matches them with 82 ideologies and traditions: the equations, cutoffs, a worked example and known limits.')

export const dynamic = 'force-dynamic'

const catalog = catalogJson as unknown as { names: Record<string, string>; rules: Record<string, Record<string, { role: string }>> }
const readings = readingsJson as unknown as {
  bands: Record<string, { k: 'o' | 'c' }>; kinds: Record<string, string>; cases: unknown[]; prompts: { kind: string }[]; first: number
  chromosomes: { name: string; regions: { bands: string[] }[] }[]
}
const visible = readings.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
const ordered = visible.filter(id => readings.bands[id].k === 'o').length
const claims = Object.values(catalog.rules).flatMap(r => Object.values(r))
const roles = (role: string) => claims.filter(c => c.role === role).length
const prompts = (kind: string) => readings.prompts.filter(p => p.kind === kind).length
const plain = (name: string) => name.replace(/ \([A-Z]{2}\)$/, '')
const KINDS: [string, string][] = [
  ['Political tradition', 'Political traditions'], ['Political tendency', 'Political tendencies'], ['Governing arrangement', 'Governing arrangements'],
  ['Philosophical position', 'Philosophical positions'], ['Economic system', 'Economic systems'], ['Specific finding', 'Specific finding'],
]
const byKind = KINDS.map(([kind, label]) => ({ label, names: Object.entries(readings.kinds).filter(([, k]) => k === kind).map(([id]) => plain(catalog.names[id])).sort() }))

const SECTIONS: [string, string][] = [
  ['overview', 'Overview'], ['questions', 'Questions and routing'], ['bands', 'From answers to bands'], ['profiles', 'What a profile is'],
  ['claims', 'Testing one claim'], ['weights', 'Weights and double counting'], ['fit', 'Fit and coverage'], ['conflicts', 'Conflicts'],
  ['grades', 'From numbers to a grade'], ['specific', 'Rules for specific profiles'], ['across', 'Looking across profiles'], ['example', 'A worked example'], ['balance', 'Strength of agreement'],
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

export default async function MethodologyPage({ searchParams }: { searchParams?: { version?: string } }) {
  if (searchParams?.version) permanentRedirect('/methodology')
  const { core, typical } = example
  return (
    <main className="paper meth">
      <header>
        <p className="paper-kicker">Scoring model 08.9 · Module edition</p>
        <h1>Methodology</h1>
        <p className="lead">Polyaxis does two separate things with your answers. It draws each belief as its own band, and it tests your answers against the defining beliefs of 82 political profiles. This page sets out the rules and the arithmetic for both.</p>
      </header>
      <div className="cols">
        <nav aria-label="On this page"><ol>{SECTIONS.map(([id, label]) => <li key={id}><a href={'#' + id}>{label}</a></li>)}</ol></nav>
        <article>

          <Part id="overview">
            <div className="flow" role="img" aria-label="Your answers feed two separate paths. One sets the bands, which are used for the genome and for comparing people. The other tests claims, which give a fit and a coverage for each profile, and then a grade.">
              <b>Your answers</b>
              <div><span>Position on each band</span><span>Belief genome</span><span>Comparison with another person</span></div>
              <div><span>Claims supported or opposed</span><span>Fit and coverage</span><span>Grade for each profile</span></div>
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
            <p>A profile is a list of claims: short statements of belief that define or usually accompany a tradition, a tendency or a form of government. The published catalog has {claims.length} claims across {Object.keys(catalog.names).length} profiles, in three roles.</p>
            <ul className="stats">
              <li><b>{roles('Core')}</b><span>Core</span>Beliefs that define the profile</li>
              <li><b>{roles('Typical')}</b><span>Typical</span>Beliefs that usually come with it</li>
              <li><b>{roles('Contradictory')}</b><span>Contradictory</span>Beliefs that conflict with it</li>
            </ul>
            <details><summary>All {Object.keys(catalog.names).length} profiles</summary>
              {byKind.map(k => <p key={k.label}><b>{k.label} ({k.names.length}).</b> {k.names.join(', ')}.</p>)}
            </details>
            <p>The profiles overlap, and many answer different questions. One is about who should own firms, another about how punishment works. So each is graded on its own, and you can match several or none.</p>
          </Part>

          <Part id="claims">
            <p>Every claim <M>i</M> carries two logical conditions on your answers, one that supports it and one that opposes it. Each condition is a list of alternatives, and each alternative can require several answers together:</p>
            <Eq>{String.raw`S_i=\bigvee_{g}\ \bigwedge_{(q,V)\in g}\big[A_q\cap V\neq\varnothing\big]`}</Eq>
            <p>In words: at least one alternative <M>g</M> is met in full, where “met” means your answer to each question <M>q</M> in it is among the accepted answers <M>V</M>. The opposing condition <M>O_i</M> has the same form. Together they give the claim a value:</p>
            <Eq>{String.raw`v_i=\begin{cases}1 & S_i \text{ holds and } O_i \text{ does not}\\ \tfrac12 & \text{both hold}\\ 0 & O_i \text{ holds and } S_i \text{ does not}\\ \text{open} & \text{neither holds}\end{cases}`}</Eq>
            <p>An open claim is left out of the fit. It is never read as opposition. Ten claims about limits on government and personal freedom rest on groups of related cases; for those, <M>v_i</M> is the average direction across the cases you answered.</p>
          </Part>

          <Part id="weights">
            <p>A claim’s weight <M>g_i</M> is 1 when the questions test it fully and ½ when they test only part of it. A claim the survey cannot test yet has weight 0.</p>
            <p>Three rules stop one opinion from being counted many times. First, claims that restate one belief form a family <M>F</M>, and a family has no more say than its strongest member. Second, a claim’s weight is split evenly over the questions <M>Q_i</M> that decided it. Third, no question can carry more than one unit of weight in a tier:</p>
            <Eq>{String.raw`\tilde m_{iq}=\frac{g_i}{|Q_i|}\cdot\frac{\max_{j\in F}g_j}{\sum_{j\in F}g_j}`}{String.raw`m_{iq}=\frac{\tilde m_{iq}}{\max\!\big(1,\ \sum_{j}\tilde m_{jq}\big)}`}</Eq>
            <p>Core claims are weighed first. Any question already used by a core claim is removed from <M>Q_i</M> before the typical claims are weighed, so an answer that helped establish the definition cannot also count as independent support.</p>
          </Part>

          <Part id="fit">
            <p>Fit is the weighted share of the evidence that supports the profile. It is worked out twice, once for core claims (<M>C</M>) and once for typical claims (<M>T</M>):</p>
            <Eq>{String.raw`\text{fit}=\frac{\sum_{i,q} m_{iq}\,v_i}{\sum_{i,q} m_{iq}}`}</Eq>
            <p>Coverage asks a different question: how much of the profile did your answers settle at all? With <M>n</M> distinct claims in the tier,</p>
            <Eq>{String.raw`\kappa=\frac{1}{n}\sum_{i\,:\,v_i\neq\text{open}} g_i`}</Eq>
            <p>Both are needed. Perfect fit on one claim out of ten is weak evidence, and the coverage cutoff is what catches it. A claim that is tested only in part adds at most ½, so coverage of some profiles can never reach 100%.</p>
          </Part>

          <Part id="conflicts">
            <p>A high average cannot buy back a broken definition. Before any cutoff is applied, the scorer looks for these:</p>
            <ul>
              <li><b>Direct conflict.</b> You oppose, or answer both ways on, a core claim that the questions test fully and that is not marked provisional. This blocks the match under the general rules.</li>
              <li><b>Reservation.</b> The same on a core claim that is tested only in part or is provisional, or support for a contradictory claim. One of these limits the grade. Two on unrelated core claims, decided by different questions, count as a direct conflict.</li>
              <li><b>Missing requirement.</b> Eight profiles name particular beliefs that must be supported outright.</li>
              <li><b>No anchor.</b> At least one fully tested core claim has to be supported without contradiction.</li>
            </ul>
          </Part>

          <Part id="grades">
            <p>Broad traditions have to show both their definition and their usual company. The other profiles are narrower, so only the core claims carry a cutoff. <M>{String.raw`\kappa_C`}</M> and <M>{String.raw`\kappa_T`}</M> are coverage of core and typical claims.</p>
            <div className="scroll">
              <table>
                <caption>Cutoffs in the general rules</caption>
                <thead><tr><th scope="col">Step</th><th scope="col">Political traditions</th><th scope="col">Other profiles</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Enough evidence</th><td data-label="Traditions">Core fit 65%, typical fit 50%, core coverage 50%, typical coverage 25%. At least two supporting questions from typical claims and three overall.</td><td data-label="Other profiles">Core fit 75% and core coverage 60%. Or core fit 100% with no reservations, when everything the survey can test is settled and that is at least half.</td></tr>
                  <tr><th scope="row">Shown as a match</th><td data-label="Traditions">Core fit 80%, typical fit 60%, support in at least half of the tradition’s most distinctive groups of claims, and no reservations or mixed answers.</td><td data-label="Other profiles">No reservation on a core claim.</td></tr>
                  <tr><th scope="row">Full, not qualified</th><td data-label="Traditions">Core fit 85%, typical fit 65%, and core coverage above 50%.</td><td data-label="Other profiles">No reservations or mixed answers.</td></tr>
                  <tr><th scope="row">Every defining belief</th><td data-label="Traditions">All supported. One left open makes it qualified.</td><td data-label="Other profiles">The same.</td></tr>
                </tbody>
              </table>
            </div>
            <p><b>What counts toward the 25%.</b> Only typical beliefs you support. In earlier editions a typical belief you opposed also counted as settled, so disagreeing with a tradition could help it clear this cutoff. Results saved in those editions keep the grade they were given.</p>
            <p>Each profile gets one of these:</p>
            <dl>
              <dt>Full match</dt><dd>Your answers support every defining belief, and it clears every step with no stated reservation.</dd>
              <dt>Qualified match</dt><dd>Established with a limit, which is written on the card.</dd>
              <dt>Narrow finding</dt><dd>A specific commitment is established, without the wider profile.</dd>
              <dt>Shared beliefs only</dt><dd>You support part of it. The profile as a whole is not established.</dd>
              <dt>Not a match</dt><dd>Nothing in it is established, or your answers conflict with it.</dd>
            <dt>In conflict</dt><dd>Your answers fit this profile and another that contradicts it. Neither is counted as a match.</dd>
              <dt>Not enough answers</dt><dd>Too few of its defining beliefs are settled to compare.</dd>
            </dl>
            <p>Three last checks run before you see a grade. If you oppose more of a profile’s defining beliefs than you support, it is not a match. If you support none of them, it cannot be “shared beliefs.” And rejecting ancestry as a basis for belonging rules out ethnic nationalism.</p>
            <p>A grade is not a probability, and Polyaxis does not rank profiles by fit.</p>
          </Part>

          <Part id="specific">
            <p>General arithmetic misses things a definition depends on. Supporting open elections says little about social democracy if you reject public services. So 67 of the 82 profiles are also named in written rules that apply on top of the general ones. Most of them hold back a grade or turn a full match into a qualified one. Some do the reverse and allow a qualified match when a stated combination of answers shows the commitment even though the totals fell short. The reason is written on the card.</p>
            <ul>
              <li><b>Graded by stated conditions instead of totals.</b> “Racism, explicit claims” needs a direct answer asserting unequal worth or rights. “Radicalism” needs a choice to replace an institution outright. The populist radical right needs every one of its stated conditions together, and views on the amount of immigration alone never count.</li>
              <li><b>Read from a few decisive questions.</b> Technocracy, national sovereignty, institutional internationalism, philosophical anarchism and the revolutionary profile turn on one narrow commitment, so the questions that ask about it directly can replace the longer list.</li>
              <li><b>Limited to a narrow finding.</b> Populism is reported as an outlook, never as a full match.</li>
            </ul>
          </Part>

          <Part id="across">
            <p>Grading each profile alone can miss an answer that rules it out. It can also match you with two profiles that contradict each other. So one last step looks at all of them together. It can lower a grade, never raise one, and the card shows which of your answers it used.</p>
            <ul>
              <li><b>Answers that rule a profile out.</b> Some answers contradict what defines a profile, however well the rest fits. For example, someone who would give government no powers at all cannot match one-party government. The grade becomes “shared beliefs only.” {Object.keys(matching.blocks).length} profiles have a list like this.</li>
              <li><b>Answers that limit it.</b> Others fit a profile badly without ruling it out. A full match then becomes a qualified one.</li>
              <li><b>Answers a full match needs.</b> Most people agree with some defining beliefs, whatever their politics. So {Object.keys(matching.confirm).length} profiles also ask for the answers that set a holder apart. If you gave a different answer, the grade becomes “shared beliefs only.” If you skipped the question or took no side, the match stays qualified. Holders can differ on a few of these. A different answer to one of those only keeps the match at qualified.</li>
              <li><b>Every defining belief.</b> A full match needs all of them. If one is open because you skipped its question, took no side or never saw it, the most the profile can be is a qualified match. The card names the open belief and the question that would settle it.</li>
              <li><b>Questions that decide it.</b> Some full matches also need one of a few named answers to a particular question. With any other answer, or none, the match stays qualified.</li>
              <li><b>Contradictory pairs.</b> We list {matching.incompatible.length} pairs of profiles that contradict each other. If your answers fit both equally well, fully or with a qualification, neither is counted as a match. Both appear below your matches, under “In conflict.” Each card names the other profile, shows the answers involved and gives a question that could settle it. If one is a full match and the other only a qualified one, the full match stays and the other moves.</li>
              <li><b>Findings.</b> Two results are never matches, because few people hold them as a view: explicit racism and electoral autocracy. They can only show as a narrow finding.</li>
              <li><b>Mixes.</b> Three pairs are real combinations, not contradictions, such as wanting voters to decide some national laws and elected representatives to make the rest. Both are shown as qualified matches with a sentence about the mix.</li>
            </ul>
            <p>Questions you skipped, never saw, or answered “unsure” or “neutral” never rule a profile out. Neither does a box you left empty. The most a missing answer can do here is keep a full match at qualified. No answer against a profile, and no question left open, can improve its grade.</p>
          </Part>

          <Part id="example">
            <p>This is minarchism, scored for the fictional person on the <Link href="/sample">sample profile</Link>. The tables come from that person’s saved record. It is from an earlier edition, which tested fewer typical beliefs. The arithmetic is the same.</p>
            <Claims title="Core claims" lines={core.lines} />
            <Eq>{String.raw`C=\frac{${core.support}}{${core.mass}}=${Math.round(core.fit * 100)}\%`}{String.raw`\kappa_C=\frac{${core.mass}}{${core.count}}=${Math.round(core.coverage * 100)}\%`}</Eq>
            <Claims title="Typical claims" lines={typical.lines} />
            <Eq>{String.raw`T=\frac{${typical.support}}{${typical.mass}}=${Math.round(typical.fit * 100)}\%`}{String.raw`\kappa_T=\frac{${typical.mass}}{${typical.count}}=${Math.round(typical.coverage * 100)}\%`}</Eq>
            <div className="gauges">
              <Gauge label="Core fit" value={core.fit} marks={[[.65, 'Enough evidence'], [.8, 'Shown as a match'], [.85, 'Full']]} />
              <Gauge label="Typical fit" value={typical.fit} marks={[[.5, 'Enough evidence'], [.6, 'Shown as a match'], [.65, 'Full']]} />
            </div>
            <p>This person meets the whole definition and has no conflicts. But they reject binding courts, want production targets set by government and want income gaps narrowed, so only half of the supporting evidence points toward minarchism. That misses the 60% needed to show a match, no written rule applies, and the grade is <b>shared beliefs only</b>.</p>
          </Part>

          <Part id="balance">
            <p>The fit treats “agree” and “strongly agree” alike: either one supports the claim. The scorer also keeps a signed balance that does separate them. Each piece of evidence gets a value <M>{'e_{iq}'}</M> of ±100, or ±50 for plain agreement or disagreement, positive when it supports the profile:</p>
            <Eq>{String.raw`B=\frac{\sum_{i,q} m_{iq}\,e_{iq}}{\sum_{i,q} m_{iq}}\in[-100,\,100]`}</Eq>
            <p>In the example, the core balance is {num(example.balance.core)} and the typical balance is {num(example.balance.typical)}. The size of the balance describes the evidence. It does not set a grade.</p>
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
            <p>Comparison links share visible positions for up to 30 days. Each visible position comes from one question, so someone with the link may be able to infer nearly every displayed answer. Revoking the link stops future access through it. Anyone who has already saved an image can keep it. Earlier survey results retain their original scoring.</p>
          </Part>

          <Part id="limits">
            <p><b>What has been checked.</b> For the earlier implementation of this model, all 29,028 profile records from 354 simulated response sets matched the reference scorer. For this page, we rebuilt the equations and general cutoffs above from scratch and compared them with the scorer used for the earlier edition (version 08.9) on 150 random sets of answers. All 12,000 profile calculations agreed on fit, coverage and the initial decision. These checks show that the software follows the rules. They say nothing about whether the rules are right.</p>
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
