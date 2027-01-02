// The methodology of one edition. page.tsx shows the one that is current. Every count is read from the rule tables.
import type { ReactNode } from 'react'
import Link from 'next/link'
import 'katex/dist/katex.min.css'
import catalogJson from '@/lib/d8/cases-3-catalog.json'
import { names } from '@/lib/d8/cases-3-profiles'
import stancesJson from '@/lib/d8/cases-3-stances.json'
import type { Stances } from '@/lib/d8/catalogs'
import { criteria, pathTo, type Criteria } from '@/lib/d8/criteria'
import readingsJson from '../d8/readings-cases-3.json'
import matching from '../d8/reconcile-cases-3.json'
import noPosition from '../d8/no-position-cases-3.json'
import { Eq, M } from './math'
import { example, type Row } from './example-cases-3'
import './methodology.css'

const catalog = catalogJson as unknown as { rules: Record<string, Record<string, { role: string; kind?: string; family: string; cites?: unknown[] }>> }
const readings = readingsJson as unknown as {
  bands: Record<string, { k: 'o' | 'c' }>; cases: unknown[]; prompts: { kind: string }[]; first: number
  chromosomes: { name: string; regions: { name: string; bands: string[] }[] }[]
}
const visible = readings.chromosomes.flatMap(c => c.regions.flatMap(r => r.bands))
const ordered = visible.filter(id => readings.bands[id].k === 'o').length
const claims = Object.values(catalog.rules).flatMap(r => Object.values(r))
/** Beliefs of one kind. Two readings of one belief count once, as in the scorer. */
const beliefs = (is: (c: (typeof claims)[number]) => boolean) => Object.values(catalog.rules).reduce((n, r) => n + new Set(Object.values(r).filter(is).map(c => c.family)).size, 0)
const counts = {
  irreducible: beliefs(c => c.kind === 'irreducible'), usual: beliefs(c => c.kind === 'application'),
  common: beliefs(c => c.role === 'Typical' && !c.kind), contrary: beliefs(c => c.role === 'Contradictory'),
}
const cited = claims.filter(c => c.cites?.length).length
const total = (table: Record<string, unknown[]>) => Object.values(table).reduce((n, rows) => n + rows.length, 0)
const prompts = (kind: string) => readings.prompts.filter(p => p.kind === kind).length
const stances = stancesJson as unknown as Stances
const profileCount = Object.keys(names).length

const KINDS: [kind: string, label: string, says: string][] = [
  ['Political tradition', 'Political traditions', 'Named schools of political thought with a history, such as liberalism or socialism.'],
  ['Political tendency', 'Political tendencies', 'Leanings that cut across traditions, such as gradualism or populism.'],
  ['Governing arrangement', 'Governing arrangements', 'Ways of organizing who holds power, and how.'],
  ['Philosophical position', 'Philosophical positions', 'Stances on an underlying question of values or knowledge.'],
  ['Economic system', 'Economic systems', 'Ways of organizing ownership and exchange.'],
  ['Specific finding', 'Findings', 'Single narrow results. They are never matches.'],
]
const isProfile = (c: Criteria) => Object.hasOwn(names, c.id)
const commas = (items: ReactNode[]) => items.map((x, i) => <span key={i}>{i > 0 && (i === items.length - 1 ? ' and ' : ', ')}{x}</span>)
const To = ({ c }: { c: Criteria }) => <Link href={pathTo(c)}>{c.name}</Link>

const SECTIONS: [string, string][] = [
  ['overview', 'Overview'], ['covers', 'What it covers'], ['questions', 'Questions and routing'], ['answers', 'What counts as an answer'], ['bands', 'From answers to bands'],
  ['profiles', 'What a profile is'], ['claims', 'Testing one belief'], ['definition', 'The definition test'], ['common', 'The common-belief test'],
  ['alone', 'The grade on its own'], ['across', 'Looking across profiles'], ['conflicts', 'Profiles that contradict'], ['grades', 'The final grades'],
  ['criteria', 'Criteria for every profile'], ['stances', 'Issue stances and personal beliefs'], ['example', 'A worked example'], ['balance', 'Strength of agreement'],
  ['comparison', 'Comparing two people'], ['tensions', 'Tensions'], ['display', 'What the results page shows'], ['sources', 'Where the rules come from'],
  ['updates', 'Updating a survey'], ['privacy', 'Privacy and earlier results'], ['limits', 'Tests and limits'],
]
const Part = ({ id, children }: { id: string; children: ReactNode }) => {
  const n = SECTIONS.findIndex(s => s[0] === id)
  return <section id={id} aria-labelledby={id + '-h'}><h2 id={id + '-h'}><span>{n + 1}</span>{SECTIONS[n][1]}</h2>{children}</section>
}
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const pct = (x: number) => Math.round(x * 100) + '%'
const num = (x: number) => String(x).replace('-', '−')
const VERDICT = { yes: 'Supported', no: 'Rejected', both: 'Both ways', open: 'Open' }

function Beliefs({ title, rows, weighed }: { title: string; rows: Row[]; weighed?: boolean }) {
  return (
    <div className="scroll">
      <table>
        <caption>{title}</caption>
        <thead><tr><th scope="col">Belief</th><th scope="col">{weighed ? 'Use' : 'Question and answer'}</th>{weighed && <th scope="col">Weight</th>}<th scope="col">Result</th></tr></thead>
        <tbody>{rows.map(x => (
          <tr key={x.id}>
            <th scope="row">{x.claim}</th>
            <td>{weighed ? [x.asked ? 'Counted in the 25% test' : 'Never fully asked, so not in the 25% test', x.verdict !== 'open' && (x.counted ? 'weighed in the 60% test' : 'no question of its own for the 60% test')].filter(Boolean).join('; ')
              : x.answers.length ? x.answers.map(a => <p key={a.question}>{a.question} <b>{a.answer}.</b></p>) : 'Not settled by the answers.'}</td>
            {weighed && <td data-label="Weight">{x.weight === 1 ? '1' : '½'}</td>}
            <td className={x.verdict === 'both' ? 'open' : x.verdict}>{VERDICT[x.verdict]}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

/** One share on its scale, with the cutoff it has to clear. */
function Gauge({ label, value, cutoff }: { label: string; value: number; cutoff: number }) {
  return (
    <div className="gauge">
      <p><b>{label}</b> {pct(value)}</p>
      <div className="bar" aria-hidden="true"><i style={{ width: pct(value) }} /><u style={{ left: pct(cutoff) }} /></div>
      <ul><li className={value >= cutoff ? 'met' : undefined}>Needs {pct(cutoff)}{value >= cutoff ? ', cleared' : ', missed'}</li></ul>
    </div>
  )
}

export default function Methodology({ label }: { label: string }) {
  const all = criteria(), profiles = all.filter(isProfile), traditions = profiles.filter(p => p.tradition)
  const untested = profiles.filter(p => p.kind === 'Political tradition' && !p.tradition)
  const neverOpen = profiles.filter(p => p.beliefs.some(b => b.neverOpen))
  const pairsOf = (id: string) => matching.incompatible.filter(([a, b]) => a === id || b === id).length
  const ex = example(), exLink = <To c={ex.main} />
  const rows = (role: string) => ex.rows.filter(r => r.role === role)
  const group = (kind: string) => all.filter(c => !isProfile(c) && c.kind === kind)
  return (
    <main className="paper meth">
      <header>
        <p className="paper-kicker">Scoring rules for {label}</p>
        <h1>Methodology</h1>
        <p className="lead">Polyaxis does two separate things with your answers. It draws each belief as its own band, and it tests your answers against the defining beliefs of {profileCount} political profiles. This page sets out both methods in full: the rules, the arithmetic, the order they run in, and what is still unproven. <a href="#criteria">Every profile’s own criteria</a> are published too, down to the answers that count.</p>
      </header>
      <div className="cols">
        <nav aria-label="On this page"><ol>{SECTIONS.map(([id, label]) => <li key={id}><a href={'#' + id}>{label}</a></li>)}</ol></nav>
        <article>

          <Part id="overview">
            <div className="flow" role="img" aria-label="Your answers feed two separate paths. One sets the bands, which are used for the genome and for comparing people. The other tests beliefs, grades each profile alone, and then looks across all of them.">
              <b>Your answers</b>
              <div><span>Position on each band</span><span>Belief genome</span><span>Comparison with another person</span></div>
              <div><span>Beliefs supported or rejected</span><span>Each profile graded alone</span><span>Final grade after looking across all</span></div>
            </div>
            <p>The two paths never mix. A profile’s grade comes from your answers directly, so the color of a band and the number of bands you share with someone have no effect on it. There is no overall left–right score and no average across beliefs.</p>
            <p>Four choices shape everything below:</p>
            <ul>
              <li><b>Several matches, or none.</b> Each profile is graded on its own. You are never assigned one type.</li>
              <li><b>Definitions are tested, not averaged.</b> Rejecting what defines a view ends the match, however well the rest fits.</li>
              <li><b>Silence is not disagreement.</b> A question you skipped, or were never asked, never counts as a no.</li>
              <li><b>Labels follow answers.</b> If your answers meet a profile’s criteria, it shows, including charged ones. The scorer sees your answers and nothing else about you.</li>
            </ul>
          </Part>

          <Part id="covers">
            <p>The survey covers {readings.chromosomes.length} subjects, which the results page draws as numbered chromosomes. Each is divided into regions, and each region holds bands, one for each position we ask about.</p>
            <details><summary>All {readings.chromosomes.length} subjects</summary>
              <div className="scroll"><table>
                <thead><tr><th scope="col">Subject</th><th scope="col">Regions</th><th scope="col">Bands</th></tr></thead>
                <tbody>{readings.chromosomes.map((c, i) => <tr key={c.name}><th scope="row">{i + 1}. {c.name}</th><td>{c.regions.map(r => r.name).join(', ')}</td><td data-label="Bands">{c.regions.reduce((n, r) => n + r.bands.length, 0)}</td></tr>)}</tbody>
              </table></div>
            </details>
            <p>The questions mix principles with concrete cases, because people often hold a principle and make exceptions to it. Both are kept. Neither overrides the other.</p>
          </Part>

          <Part id="questions">
            <p>Allow about 90 minutes. This is a reading estimate; completion times for this edition have yet to be measured. You can return to a saved draft from your history in the same browser or account.</p>
            <p>Questions on one topic come together in a short module, and the order of the modules varies from person to person. Your draft keeps the order it was given, including which case comes first in each pair, and a question always comes after the ones it depends on.</p>
            <p>Earlier answers can open follow-ups. If you revise an answer, follow-ups that no longer apply are removed before scoring. Your draft sets those answers aside in case you change the first one back. They are never scored or shown in your result.</p>
            <p>In paired cases you see two situations together and can keep or change your first answer. That records a distinction you chose to draw after seeing the contrast. In a grid, each row is a separate answer. Connected choices such as less, equal and more are alternatives on one range, and only steps marked “Also” include the earlier ones.</p>
          </Part>

          <Part id="answers">
            <p>Before any profile is tested, each answer is read as either taking a position or taking none.</p>
            <ul>
              <li><b>No position.</b> Skipped, not sure, neutral, “something else,” “it depends” and “no preference” are all read as no answer. They neither support nor reject anything.</li>
              <li><b>Exceptions.</b> On {noPosition.definite.length} questions the choice coded “other” says something definite, such as “only with conditions,” so it counts. On the ownership questions, “Allow it. No preference” counts as allowing.</li>
              <li><b>Checklists.</b> Each ticked box is read separately. Ticking “something else” beside real boxes drops only that box.</li>
              <li><b>Empty boxes.</b> A box you left empty almost never counts. It counts as a no only on a few questions that ask you to choose everything that applies, such as what government should guarantee a family, and only if you ticked at least one real choice and not “something else.”</li>
            </ul>
            <p>Agree and strongly agree count the same for a grade unless a rule names one of them. The difference is kept for the bands and for <a href="#balance">strength of agreement</a>.</p>
          </Part>

          <Part id="bands">
            <p>The genome has {visible.length} visible bands. Another {Object.keys(readings.bands).length - visible.length} readings appear only in the details. <b>Each reading is decided by one question.</b> Keeping a handgun at home and carrying one in public are separate bands because they are separate questions.</p>
            <p>{ordered} of the visible bands are ordered: they run between two opposite answers. A fixed table gives each answer choice <M>c</M> a position <M>{'m_b(c)'}</M> between −100 and +100. Your position on band <M>b</M> is</p>
            <Eq>{String.raw`x_b=\frac{1}{|A_b|}\sum_{c\in A_b} m_b(c)`}</Eq>
            <p>where <M>A_b</M> is the set of choices you picked on that band’s question. Most questions allow one choice, so this is usually a lookup. If you picked several, they count equally. If any of them has no place on the scale, the band is left off the scale. On agreement questions, strong agreement is +100, agreement +50, disagreement −50 and strong disagreement −100. A neutral answer leaves the band blank and is labeled neutral.</p>
            <p>The other {visible.length - ordered} bands are named. They keep the exact choice or choices you made, and their shades imply no ranking.</p>
            <p>Color shows the same number twice. Hue moves through four fixed colors from −100 to +100, and color strength grows with distance from the middle:</p>
            <Eq>{String.raw`w(x)=0.16+0.84\left(\frac{|x|}{100}\right)^{0.85}`}</Eq>
            <p>The sign only says which of the two printed answers you are nearer to. Teal on one band and teal on another need not point the same political way.</p>
          </Part>

          <Part id="profiles">
            <p>A profile is a list of beliefs, each tied to the answers that support it and the answers that reject it. Every belief has one of four roles, and the role decides what happens when you accept or reject it.</p>
            <div className="scroll"><table>
              <caption>The four roles, across {profileCount} profiles</caption>
              <thead><tr><th scope="col">Role</th><th scope="col">What it means</th><th scope="col">If you reject it</th><th scope="col">How many</th></tr></thead>
              <tbody>
                <tr><th scope="row">Defining</th><td>Nobody who rejects it could hold the view</td><td data-label="If you reject it">No match</td><td data-label="How many">{counts.irreducible}</td></tr>
                <tr><th scope="row">Usual case</th><td>An application most holders accept, though some do not</td><td data-label="If you reject it">Qualified at most</td><td data-label="How many">{counts.usual}</td></tr>
                <tr><th scope="row">Common</th><td>Often goes with the view without defining it</td><td data-label="If you reject it">Weighs against a tradition. No effect elsewhere</td><td data-label="How many">{counts.common}</td></tr>
                <tr><th scope="row">Contradictory</th><td>The view rejects it</td><td data-label="If you reject it">No effect. <b>Holding</b> it means qualified at most</td><td data-label="How many">{counts.contrary}</td></tr>
              </tbody>
            </table></div>
            <p>Where the profile states one defining belief in two ways, the two count once. A belief that several profiles hold is written once and shared, so the same answers always support it.</p>
            <p>Profiles come in several kinds. They overlap, and many answer different questions: one is about who should own firms, another about how punishment works. That is why each is graded alone.</p>
            <dl>{KINDS.map(([kind, name, says]) => <div key={kind} className="kind"><dt>{name} ({profiles.filter(p => p.kind === kind).length})</dt><dd>{says}</dd></div>)}</dl>
          </Part>

          <Part id="claims">
            <p>Every belief <M>i</M> carries two logical conditions on your answers, one that supports it and one that rejects it. Each condition is a list of alternatives, and each alternative can require several answers together:</p>
            <Eq>{String.raw`S_i=\bigvee_{g}\ \bigwedge_{(q,V)\in g}\big[A_q\cap V\neq\varnothing\big]`}</Eq>
            <p>In words: at least one alternative <M>g</M> is met in full, where “met” means your answer to each question <M>q</M> in it is among the accepted answers <M>V</M>. A few alternatives also name an answer you must <i>not</i> have given, or a box that counts only when it is ticked alone. The rejecting condition <M>O_i</M> has the same form. Together they give the belief a value:</p>
            <Eq>{String.raw`v_i=\begin{cases}1 & S_i \text{ holds and } O_i \text{ does not}\\ \tfrac12 & \text{both hold}\\ 0 & O_i \text{ holds and } S_i \text{ does not}\\ \text{open} & \text{neither holds}\end{cases}`}</Eq>
            <p>These are called supported, both ways, rejected and open. An open belief is never read as rejection, and no belief is an average of several answers. Where a belief depends on two or more cases together, such as holding leaders you like and leaders you dislike to the same limits, one alternative names all of those answers.</p>
          </Part>

          <Part id="definition">
            <p><b>Every profile has to pass this test.</b> Count its defining beliefs by result: <M>Y</M> supported, <M>N</M> rejected, <M>B</M> both ways and <M>L</M> left open. Each counts as one, however many questions bear on it. The definition is met when</p>
            <Eq>{String.raw`N=0,\qquad B=0,\qquad Y>L`}</Eq>
            <p>If <M>{'L>0'}</M>, two more conditions apply: no usual case may be rejected or answered both ways, and no contradictory belief may be held. There is no average, so strong support for one defining belief cannot make up for rejecting another.</p>
            <p>{neverOpen.length === 1 ? 'One profile goes' : 'A few profiles go'} further and cannot match at all while one particular defining belief is open: {commas(neverOpen.map(p => <><To c={p} /> (“{p.beliefs.find(b => b.neverOpen)!.claim.replace(/\.$/, '')}”)</>))}.</p>
          </Part>

          <Part id="common">
            <p><b>Only broad traditions have to pass this one.</b> Meeting a short definition is not enough to place someone in a whole school of thought, so {traditions.length} profiles must also show enough of the beliefs that usually come with them: {commas(traditions.map(p => <To c={p} key={p.id} />))}.</p>
            {untested.length > 0 && <p>{commas(untested.map(p => <To c={p} key={p.id} />))} {untested.length === 1 ? 'is' : 'are'} listed as {untested.length === 1 ? 'a political tradition' : 'political traditions'} and {untested.length === 1 ? 'does' : 'do'} not take this test. Their definitions are specific enough to stand alone.</p>}
            <p>Each common belief has a weight <M>g_i</M>: 1 when the questions test it fully and ½ when they test only part of it. All three conditions must be met.</p>
            <p><b>Enough of them supported.</b> Add the weights of the common beliefs you support and divide by the number <M>n</M> of common beliefs the survey asked you about. It asked you about one if it showed you every question for at least one way to support it, even if you skipped them. The result must be at least 25%:</p>
            <Eq>{String.raw`\kappa=\frac{1}{n}\sum_{i\,:\,v_i=1} g_i\ \ge\ 0.25`}</Eq>
            <p><b>Mostly in favor.</b> Of the common beliefs you settled, at least 60% of the weight must be in favor. A question that already spoke for or against a defining belief or a usual case is left out here, so one answer is not used twice. Each belief’s weight is split evenly over the questions <M>Q_i</M> left to it, and no question carries more than one unit:</p>
            <Eq>{String.raw`m_{iq}=\frac{g_i/|Q_i|}{\max\!\big(1,\ \sum_{j} g_j/|Q_j|\big)}`}{String.raw`\text{fit}=\frac{\sum_{i,q} m_{iq}\,v_i}{\sum_{i,q} m_{iq}}\ \ge\ 0.60`}</Eq>
            <p>The sum under <M>m</M> runs over the beliefs that use question <M>q</M>. A belief you answered both ways counts as half in favor. An open one is left out.</p>
            <p><b>More than the definition.</b> The common beliefs you support must rest on at least two questions beyond those left out above.</p>
          </Part>

          <Part id="alone">
            <p>Those two tests give each profile a first grade.</p>
            <div className="scroll"><table>
              <thead><tr><th scope="col">Result of the tests</th><th scope="col">First grade</th></tr></thead>
              <tbody>
                <tr><th scope="row">Definition met, nothing open, and the common-belief test passed where it applies</th><td>Full match</td></tr>
                <tr><th scope="row">The same, with at least one defining belief open</th><td>Qualified match</td></tr>
                <tr><th scope="row">Either test failed, but more defining beliefs supported than rejected</th><td>Shared beliefs only</td></tr>
                <tr><th scope="row">Anything else</th><td>Not a match</td></tr>
              </tbody>
            </table></div>
            <p>One profile has a rule of its own here. If you say ancestry is irrelevant to belonging, <To c={all.find(c => c.id === 'CULT.06')!} /> is not a match, whatever your other answers.</p>
          </Part>

          <Part id="across">
            <p>Grading each profile alone can miss an answer that rules it out, or match you with two profiles that contradict each other. So one last step looks at all of them together. <b>It can lower a grade and never raise one.</b> It runs in this order, and your card shows which of your answers it used.</p>
            <ol className="steps">
              <li><b>Rule-outs.</b> Some answers contradict what defines a profile, however well the rest fits. Someone who would give government no powers at all cannot match one-party government. The grade becomes “shared beliefs only.” There are {total(matching.blocks)} of these across {Object.keys(matching.blocks).length} profiles.</li>
              <li><b>Limits.</b> Others fit a profile badly without ruling it out. A full match becomes qualified. There are {total(matching.limits)} across {Object.keys(matching.limits).length} profiles.</li>
              <li><b>Expected answers.</b> {Object.keys(matching.confirm).length} profiles name answers a holder would usually give. A different answer makes a full match qualified. Leaving the question open costs nothing.</li>
              <li><b>Usual cases and contradictory beliefs.</b> A full match becomes qualified if you rejected a usual case, answered both ways on one, or hold a belief the view rejects. The card names it.</li>
              <li><b>Contradictory pairs.</b> Profiles that cannot both be held are compared. <a href="#conflicts">The next section</a> covers this.</li>
              <li><b>Deciding questions.</b> {Object.keys(matching.deciding).length} profiles also need one of a few named answers to a particular question for a full match. With any other answer, or none, the match is qualified.</li>
              <li><b>Mixes.</b> {matching.mixes.length === 3 ? 'Three' : matching.mixes.length} pairs are real combinations, such as wanting voters to decide some national laws and elected representatives to make the rest. If you would fully match both, both become qualified, with a sentence about the mix.</li>
              <li><b>Findings.</b> Explicit racism and electoral autocracy are never matches. They can only show as a narrow finding.</li>
              <li><b>Three answers.</b> A full match must rest on at least three separate answers. Those behind its defining beliefs, usual cases, expected answers and deciding questions all count. With fewer, it is qualified.</li>
            </ol>
            <p>Questions you skipped, never saw, or answered “unsure” or “neutral” never rule a profile out. The most a missing answer can do here is hold a match at qualified, and the card names the question that would settle it. No answer against a profile can improve its grade.</p>
          </Part>

          <Part id="conflicts">
            <p>We list {matching.incompatible.length} pairs of profiles that contradict each other. Most are worked out from the rules: a way of holding one is an answer that rejects the other. The rest are added by hand, each with a written reason.</p>
            <div className="scroll"><table>
              <caption>When your answers fit both profiles of a pair</caption>
              <thead><tr><th scope="col">One profile</th><th scope="col">The other</th><th scope="col">What happens</th></tr></thead>
              <tbody>
                <tr><th scope="row">Full</th><td>Full</td><td>Both move to “In conflict.” Neither is a match</td></tr>
                <tr><th scope="row">Qualified</th><td>Qualified</td><td>Both move to “In conflict”</td></tr>
                <tr><th scope="row">Full</th><td>Qualified</td><td>The full match stays. The qualified one moves</td></tr>
              </tbody>
            </table></div>
            <p>The grades compared are those left after the first four steps. A match still waiting on a deciding question is compared as full, so leaving a question open can never take a profile out of a conflict. Each card names the other profile, shows the answers that collide, and gives a question that could settle it.</p>
          </Part>

          <Part id="grades">
            <dl>
              <dt>Full match</dt><dd>Your answers support every defining belief, the match rests on at least three separate answers, and nothing limits it.</dd>
              <dt>Qualified match</dt><dd>Established with a limit, which is written on the card.</dd>
              <dt>In conflict</dt><dd>Your answers fit this profile and another that contradicts it. Neither is counted as a match, unless the other fits more fully.</dd>
              <dt>Narrow finding</dt><dd>A specific commitment is established, without a wider view.</dd>
              <dt>Shared beliefs only</dt><dd>You support more of its defining beliefs than you reject. The profile as a whole is not established.</dd>
              <dt>Not a match</dt><dd>Your answers reject as much of the definition as they support, or more.</dd>
              <dt>Not enough answers</dt><dd>Too few of its defining beliefs are settled to compare.</dd>
            </dl>
            <p>A grade is not a probability, and Polyaxis does not rank profiles by fit. Two full matches are equally full, whatever share of the common beliefs each one drew on.</p>
          </Part>

          <Part id="criteria">
            <p>These are the defining beliefs of every profile. Open a profile’s page for the rest: the exact questions and answers that support or reject each belief, its usual cases, limits and rule-outs, the profiles that contradict it, and its sources.</p>
            {KINDS.map(([kind, name]) => {
              const list = profiles.filter(p => p.kind === kind)
              return <details key={kind}><summary>{name} ({list.length})</summary>
                <dl className="criteria">{list.map(p => <div key={p.id}>
                  <dt><To c={p} /></dt>
                  <dd>{p.irreducible.length > 0 ? <ul>{p.irreducible.map(f => <li key={f[0].id}>{f[0].claim}</li>)}</ul> : p.says}
                    <small>{[p.usual.length && `${p.usual.length} usual`, p.common.length && `${p.common.length} common${p.tradition ? ', tested' : ''}`, p.contrary.length && `${p.contrary.length} contradictory`,
                      p.rules.filter(r => r.kind === 'limits').length && many(p.rules.filter(r => r.kind === 'limits').length, 'limit'), p.rules.filter(r => r.kind === 'blocks').length && many(p.rules.filter(r => r.kind === 'blocks').length, 'rule-out'),
                      pairsOf(p.id) && `contradicts ${pairsOf(p.id)}`].filter(Boolean).join(' · ')}</small></dd>
                </div>)}</dl>
              </details>
            })}
            <p>A note on three charged ones:</p>
            <ul>
              <li><b><To c={all.find(c => c.id === 'AUTH.RAC')!} />.</b> Any one of four things shows this finding: saying some racial groups are worth more than others, naming race as something that gives a person greater moral worth, rejecting equal voting rights regardless of race, or rejecting both equal police protection regardless of race and everyone’s equal worth. Views on immigration, crime or affirmative action play no part.</li>
              <li><b><To c={all.find(c => c.id === 'AUTH.NS')!} />.</b> It needs the defining beliefs of fascism, nationhood by ancestry, and the belief that some racial groups are worth more than others. Historical National Socialism centered on antisemitism, and the survey has no question about it.</li>
              <li><b><To c={all.find(c => c.id === 'SOC.03')!} />.</b> Views on the amount of immigration are never enough for it.</li>
            </ul>
          </Part>

          <Part id="stances">
            <p>An issue stance is a position on one issue, such as guns, trade or immigration. It is not an ideology, so the results page shows stances in a group of their own, after the profiles, with opposed stances side by side.</p>
            <ul>
              <li><b>Grades.</b> A stance takes the definition test and not the common-belief test. Its usual cases, contradictory beliefs and three answers work as they do for a profile. Its common beliefs are shown on its card and never change its grade.</li>
              <li><b>Contradictions.</b> {stances.incompatible.length} more pairs contradict each other, either two stances or a stance and a profile. A pair is listed only if no set of answers could fully match both. Here only a stance can be lowered. A stance never changes the grade of a profile.</li>
              <li><b>Findings.</b> Some positions come down to a single statement. Those have no grade. They appear as narrow findings when your answers say them directly.</li>
            </ul>
            <p><b>Personal beliefs</b> are about things outside politics: faith, spirits, strange reports, official accounts and science. They are graded and paired by the same rules as the stances, and the results page lists them among the profiles. None of them can change the grade of a political profile, and no answer about prayer, spirits or miracles counts toward the ones about official accounts or science.</p>
            {[['Issue stance', 'Issue stances'], ['Personal belief', 'Personal beliefs'], ['Specific finding', 'Findings on single issues']].map(([kind, name]) => {
              const list = group(kind)
              return <details key={kind}><summary>{name} ({list.length})</summary>
                <dl className="criteria">{list.map(p => <div key={p.id}><dt><To c={p} /></dt><dd>{p.irreducible.length > 0 ? <ul>{p.irreducible.map(f => <li key={f[0].id}>{f[0].claim}</li>)}</ul> : p.says}
                  {p.beside && <small>{p.beside.label ? 'beside' : 'opposite'} {p.beside.name}</small>}</dd></div>)}</dl>
              </details>
            })}
          </Part>

          <Part id="example">
            <p>This is {exLink}, scored under the current rules for the fictional person on the <Link href="/sample">sample profile</Link>. It takes both tests, because it is a tradition.</p>
            <p><b>1. The definition.</b> Both defining beliefs are supported and none is open, so <M>{'Y=2'}</M> and <M>{'N=B=L=0'}</M>. The definition is met.</p>
            <Beliefs title="Defining beliefs" rows={rows('irreducible')} />
            <p><b>2. The common beliefs.</b> The survey asked this person about {ex.asked} of them. The supported ones weigh {ex.supported} in all. Of the weight their answers settled, {ex.favor} out of {ex.settled} is in favor:</p>
            <Eq>{String.raw`\kappa=\frac{${ex.supported}}{${ex.asked}}=${(100 * ex.supported / ex.asked).toFixed(1)}\%`}{String.raw`\text{fit}=\frac{${ex.favor}}{${ex.settled}}=${(100 * ex.favor / ex.settled).toFixed(1)}\%`}</Eq>
            <div className="gauges"><Gauge label="Common beliefs supported" value={ex.supported / ex.asked} cutoff={.25} /><Gauge label="Settled weight in favor" value={ex.favor / ex.settled} cutoff={.6} /></div>
            <p>The supported ones rest on {ex.beyond} further questions, well past the two needed. All three conditions are met, so the first grade is a full match.</p>
            <details><summary>All {rows('common').length} common beliefs</summary><Beliefs title="Common beliefs" rows={rows('common')} weighed /></details>
            <p><b>3. Looking across.</b> No rule-out or limit applies. But two of the four usual cases are rejected:</p>
            <Beliefs title="Usual cases" rows={rows('application')} />
            <p>So the final grade is a <b>qualified match</b>, and the card says why: “{ex.result.policy}”</p>
            <p><b>A contrast.</b> The same person also meets the whole definition of <To c={ex.contrast} /> and passes its common-belief test. Graded alone, it is a full match. Then the rule-outs apply, and it ends as <b>shared beliefs only</b>. The card reads: “{ex.contrast.result.policy}”</p>
          </Part>

          <Part id="balance">
            <p>A grade treats “agree” and “strongly agree” alike: either one supports the belief. The scorer also keeps a signed balance that does separate them. Each piece of evidence gets a value <M>{'e_{iq}'}</M> of ±100, or ±50 for plain agreement or disagreement, positive when it supports the profile. It is weighted by the belief’s weight, split over the questions that decided it:</p>
            <Eq>{String.raw`B=\frac{\sum_{i,q} (g_i/|Q_i|)\,e_{iq}}{\sum_{i,q} g_i/|Q_i|}\in[-100,\,100]`}</Eq>
            <p>One balance is kept for defining beliefs, and one for usual cases and common beliefs together. In the example they are {num(ex.result.Core)} and {num(ex.result.Typical)}. The balance describes the evidence and draws the marks on a profile’s card. It does not set a grade.</p>
          </Part>

          <Part id="comparison">
            <p>Two results are compared only when they come from the same survey edition. For each band where both people, <M>P</M> and <M>R</M>, have a position:</p>
            <Eq>{String.raw`d_b=\begin{cases}0 & x_b^P=x_b^R\\ 1 & \text{same side, different strength}\\ 2 & \text{any other difference}\end{cases}`}</Eq>
            <p>Strength counts only on scales that ask for it, such as agree and strongly agree. Values of 1 are marked in yellow and values of 2 in red. Skipped, unsure, neutral, unasked and off-scale answers leave the band out. Named bands agree only when the chosen sets are identical. The headline is two counts: the bands you both answered, and how many of those differ.</p>
            <p><b>Are we related?</b> This card turns the same comparison into one word. It takes the share of jointly held bands where <M>d_b</M> is 0 or 1:</p>
            <Eq>{String.raw`s=\frac{\#\{b: d_b\le 1\}}{\#\{b: \text{both hold a position}\}}`}</Eq>
            <div className="scroll"><table>
              <thead><tr><th scope="col">Word</th><th scope="col">Share</th></tr></thead>
              <tbody>{[['Siblings', '85% or more'], ['First cousins', '75% to under 85%'], ['Second cousins', '65% to under 75%'], ['Distant cousins', '55% to under 65%'], ['Strangers', 'Under 55%']].map(([w, s]) => <tr key={w}><th scope="row">{w}</th><td>{s}</td></tr>)}</tbody>
            </table></div>
            <p>Two sets of random answers share about 35%. With fewer than 40 jointly held bands, no word is given. The cutoffs are a first version, set without real pairs of people, and may change. The word says how alike two sets of positions are, and nothing about who is right.</p>
          </Part>

          <Part id="tensions">
            <p>A tension is a listed pair of questions with listed answers. It is raised when your two answers both fall on the list. There are {readings.cases.length + readings.prompts.length} of them: {readings.cases.length + prompts('principle and case')} set a principle against a concrete case, {prompts('paired cases')} put two similar cases side by side, and the rest look at how far a view goes or what you would trade for it. Your results show {readings.first} at first, with pairs of similar cases before the others. You can ask to see the rest.</p>
            <p>A tension is a reason to look again. Context can explain it, and so can memory, tiredness or the order of the cases. We don’t treat one as proof of a double standard, and it does not lower a grade.</p>
          </Part>

          <Part id="display">
            <ul>
              <li><b>The genome.</b> Every band is drawn at the same height, so size never suggests importance. A blank band means no position, and opening it says why.</li>
              <li><b>Matches.</b> Cards are grouped by kind. Within a group they run from full match down, then alphabetically. Nothing is ordered by a score.</li>
              <li><b>A profile’s card.</b> “Agrees on 2 of 3” counts defining beliefs. The card lists those you support, reject, answered both ways or left open, with the answers behind each one, and states any limit in words. It calls usual cases and common beliefs “typical.”</li>
              <li><b>Share cards.</b> You choose which matches appear. No card is drawn from the subjects “Ethics and religion” or “Beyond politics.”</li>
              <li><b>Deep Dive.</b> Where it is offered, this optional essay is written by an AI model from your answers and grades. It is an interpretation. It runs after scoring and cannot change a band or a grade.</li>
            </ul>
          </Part>

          <Part id="sources">
            <p>Each profile has a short description that draws on primary texts, scholarly works or reference works, in most cases on both a primary and a secondary source. The list of beliefs follows that description, and each belief is tied to the survey answers that express it. The sources are listed on each profile’s page.</p>
            <p><b>How far the sourcing goes.</b> The sources support the profile as a whole. Of {claims.length.toLocaleString('en-US')} belief entries in the profiles, {cited} are also checked against a named passage. The others are our reading of the description, and so is every choice of which answer shows which belief.</p>
            <p>The build that writes the rules refuses to run if an ordinary profile has fewer than three questions behind its definition, if one answer counts both for and against a definition, if a contradictory pair has neither an answer nor a written reason behind it, or if a question is read by no rule and nobody has said why.</p>
          </Part>

          <Part id="updates">
            <p>A released edition is frozen. Its questions, answers and rules do not change, so a saved result keeps the grades it was given. A change needs a new edition.</p>
            <p>A draft keeps its question edition. After you finish it, your private result may offer “Review my survey update” and will say roughly how long it takes. A clarified wording can keep your answer. A new situation, a changed choice or a different decision needs a fresh one. Answers that depend on an earlier question are set aside until the new path reaches them.</p>
            <p>The update is scored whole, as a separate result. The original and its links stay as they were. Across editions, a difference can come from the situation you were asked about as well as from a change in your views.</p>
          </Part>

          <Part id="privacy">
            <p>A link can open a read-only copy of a whole result. A comparison code carries visible positions alone. Each visible position comes from one question, so someone with either may be able to infer nearly every displayed answer. Both last until their owner turns them off, or until an end date they set. Anyone who has already saved an image can keep it. The <Link href="/privacy">privacy policy</Link> has the details.</p>
          </Part>

          <Part id="limits">
            <p><b>What has been tested.</b> Before release we wrote 71 fictional people with varied and sometimes extreme sincere views, and listed in advance the results each should and should not get. Separate runs of an AI model answered the survey as each person without seeing that list.</p>
            <div className="scroll"><table>
              <caption>Test on fictional people</caption>
              <thead><tr><th scope="col">Measure</th><th scope="col">First run</th><th scope="col">After seven rule fixes</th></tr></thead>
              <tbody>
                <tr><th scope="row">Expected results found</th><td data-label="First run">1,623 of 1,685 (96.3%)</td><td data-label="After fixes">1,640 of 1,685 (97.3%)</td></tr>
                <tr><th scope="row">Results that should not appear, but did</th><td data-label="First run">19 of 3,572</td><td data-label="After fixes">16 of 3,572</td></tr>
              </tbody>
            </table></div>
            <p>Read those figures with care. The fixes came from the same test, so the second column is not independent. One more rule, on direct democracy, was tightened afterward. The people, the answer key and the rules share authors. This shows that the rules do what they are meant to do for sincere, consistent answers. It is not evidence about real people.</p>
            <ul>
              <li><b>Small slips matter.</b> When the same 71 were given ordinary mistakes, such as misreading a question, 31 gained or lost at least one result.</li>
              <li><b>Repeat answers vary.</b> Four were answered twice. Between 78% and 90% of answers agreed, and two to eight results changed for each.</li>
              <li><b>People match a lot.</b> Each matched about 22 of the {profileCount} profiles, 15 of them in full. Widely held views, such as moral objectivism, matched nearly everyone.</li>
            </ul>
            <p><b>What is still unknown or uncertain.</b></p>
            <ul>
              <li><b>Accuracy for real people.</b> There is no study yet of whether people recognize themselves in their grades, or get the same result twice.</li>
              <li><b>The cutoffs are judgments.</b> The weights of 1 and ½, the 25% and 60%, and the minimum of three answers were chosen, not estimated from respondents. We expect to revise them once there is enough data.</li>
              <li><b>One question decides each band.</b> A misread question moves that band, and there is no second item to average it out.</li>
              <li><b>Only listed contradictions are caught.</b> Two profiles that pull against each other can still both match if their pair is not on our list.</li>
              <li><b>Definitions are contested.</b> Scholars and adherents disagree about what defines many of these traditions, and a different list of beliefs would give different grades.</li>
              <li><b>The setting is the United States.</b> Many cases assume American institutions.</li>
            </ul>
            <p>If a profile’s criteria look wrong to you, <Link href="/contact">tell us which one and why</Link>.</p>
            <p className="ends"><Link href="/d8/survey">Start the survey</Link><Link href="/sample">See the sample profile</Link><Link href="/archive/reports">Find earlier results</Link></p>
          </Part>
        </article>
      </div>
    </main>
  )
}
