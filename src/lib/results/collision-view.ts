import { QuestionWithLinks, ResponsesMap, TensionScore } from '@/lib/database.types'
import {
  getTensionQuestionDetails,
  type CollisionPairSummary
} from '@/lib/tension-analyzer'

/**
 * Shared collision-pair presentation logic. The overview's "what stands
 * out" insight and the conflicts page rank and narrate pairs through
 * these helpers, so the two surfaces can never disagree.
 */

const sideKey = (s: { axis_id: string; pole: number }) => `${s.axis_id}:${s.pole}`

// Show clear reversals of stronger stated preferences before situational changes.
export function rankCollisionPairs(
  pairs: CollisionPairSummary[],
  tensions: TensionScore[]
): CollisionPairSummary[] {
  const byKey = new Map(tensions.map(t => [t.pair_key, t]))
  const priority=(pair:CollisionPairSummary)=>{
    const probes=pair.probe_keys.flatMap(k=>byKey.get(k)??[])
    const gaps=probes.filter(t=>t.ideals.contradicts_ideals).map(t=>
      Math.abs((t.ideals.side_a_support??0)-(t.ideals.side_b_support??0)))
    return [Number(pair.classification!=='inconclusive'),Math.max(0,...gaps),
      gaps.length,Number(pair.classification==='cross_pressured'),
      probes.reduce((sum,t)=>sum+Math.abs(t.lean),0)]
  }
  return pairs.filter(p=>p.probes_answered>0).map(pair=>({pair,key:priority(pair)}))
    .sort((a,b)=>a.key.map((v,i)=>b.key[i]-v).find(n=>n!==0)??0)
    .map(item=>item.pair)
}

const names:Record<string,string>={
  'State-Directed':'Government direction','Market-Directed':'Market choice','Civil Liberties':'Civil liberties',
  'Moral Contextualist':'Context-sensitive judgment','Tech-Accelerative':'Faster adoption of technology',
  Gradualist:'Gradual reform',Sovereigntist:'National sovereignty',Transformative:'Rapid systemic change',
  Skeptical:'Scrutiny of institutions',Ecocentric:'Nature for its own sake','Representative Deliberation':'Representative government',
  Restorative:'Repairing harm',Localized:'Local control',Universalist:'Equal concern for everyone',
  Redistributionist:'Redistribution',Dove:'Restraint in using force',Trusting:'Trust in institutions',
  Centralized:'Central authority','Property-Rights':'Property rights',Traditionalist:'Preserving traditions',
  Progressivist:'Cultural change','Tech-Cautious':'Caution about new technology','Value Pluralist':'Balancing multiple values',
  Anthropocentric:'Human welfare',Constitutionalist:'Constitutional limits',Retributive:'Punishment',
  Hawk:'Readiness to use force','Direct Democracy':'Direct public votes','Popular/Elected Judgment':'Public or elected judgment',
  'Moral Monist':'One guiding value','Moral Objectivist':'Universal moral standards','Security/Order':'Public safety',
  Majoritarian:'Majority rule',Integrationist:'International cooperation',Particularist:'Duties to your community',
  'Expert Delegation':'Expert judgment'
}
const plain=(label:string)=>names[label]??label

/** One mirrored probe of a pair, flattened for client rendering. */
export interface ProbeViewModel {
  pairKey: string
  opposingLabel: string
  opposingAxisName: string
  questionText: string | null
  answerLabel: string
  priorWinner: number | null
  outcome: 'protected' | 'traded' | 'neutral' | 'unanswered'
  /** 'strongly' | 'mildly' | '' from the single answer's intensity. */
  intensityWord: string
  genuineDilemma: boolean
  /** Set when this single choice ran against the stated ideals. */
  contradictedLabel: string | null
  contradictedSupport: number | null
}

/** One collision pair, flattened and serializable for client components. */
export interface CollisionPairViewModel {
  pairId: string
  axisA: string
  axisB: string
  sharedLabel: string
  sharedAxisId: string
  sharedAxisName: string
  otherAxisName: string
  classification: CollisionPairSummary['classification']
  direction: -1 | 0 | 1
  probesAnswered: number
  probeCount: number
  narrative: string
  anyContradiction: boolean
  probes: ProbeViewModel[]
}

function buildProbeViewModels(
  pair: CollisionPairSummary,
  tensions: TensionScore[],
  questions: QuestionWithLinks[],
  responses: ResponsesMap
): ProbeViewModel[] {
  const byKey = new Map(tensions.map(t => [t.pair_key, t]))
  return pair.probe_keys
    .map(key => byKey.get(key))
    .filter((t): t is TensionScore => !!t)
    .map(tension => {
      const sharedIsA = sideKey(tension.side_a) === sideKey(pair.shared_pole)
      const opposing = sharedIsA ? tension.side_b : tension.side_a
      const term = sharedIsA ? tension.lean : -tension.lean
      const outcome: ProbeViewModel['outcome'] =
        tension.answered_count === 0 ? 'unanswered' :
        term > 0 ? 'protected' :
        term < 0 ? 'traded' : 'neutral'
      const detail = getTensionQuestionDetails(tension, responses, questions)[0] ?? null

      // Stated support for the value that lost this probe, when the
      // single answer ran against the respondent's stronger stated ideal.
      const contradicted =
        tension.ideals.contradicts_ideals === 'side_a' ? tension.side_a :
        tension.ideals.contradicts_ideals === 'side_b' ? tension.side_b : null
      const contradictedSupport = contradicted
        ? (contradicted === tension.side_a ? tension.ideals.side_a_support : tension.ideals.side_b_support)
        : null

      return {
        pairKey: tension.pair_key,
        opposingLabel: plain(opposing.label),
        opposingAxisName: opposing.axis_name,
        questionText: detail?.question.text ?? null,
        answerLabel: detail ? ['Strongly disagree','Disagree','Neutral','Agree','Strongly agree'][detail.response+2] : 'No scored answer',
        priorWinner: tension.lean>0?tension.ideals.side_a_support:tension.lean<0?tension.ideals.side_b_support:null,
        outcome,
        intensityWord:
          detail && detail.intensity >= 1 ? 'strongly' :
          detail && detail.intensity > 0 ? 'mildly' : '',
        genuineDilemma: tension.ideals.genuine_dilemma,
        contradictedLabel: contradicted ? plain(contradicted.label) : null,
        contradictedSupport
      }
    })
}

/**
 * One-sentence pair narrative built from the actual probe outcomes.
 * Opposing values are qualified with their axis, because several axes
 * share similar pole vocabulary and an unqualified sentence can read as
 * an axis colliding with itself.
 */
function pairNarrative(pair: CollisionPairSummary, probes: ProbeViewModel[]): string {
  const value = plain(pair.shared_pole.label)
  const win=probes.find(p=>p.outcome==='protected')
  const loss=probes.find(p=>p.outcome==='traded')
  if(pair.classification==='inconclusive')return 'There is no clear pattern across the two choices.'
  if(win&&loss)return 'You chose '+value.toLowerCase()+' over '+win.opposingLabel.toLowerCase()+', but chose '+loss.opposingLabel.toLowerCase()+' over '+value.toLowerCase()+'.'
  return value+(win?' came first in both decisions.':' gave way in both decisions.')
}

export function buildCollisionPairViewModel(
  pair: CollisionPairSummary,
  tensions: TensionScore[],
  questions: QuestionWithLinks[],
  responses: ResponsesMap
): CollisionPairViewModel {
  const probes = buildProbeViewModels(pair, tensions, questions, responses)
  // Every opposing side sits on the pair's other axis.
  const otherAxisName = probes[0]?.opposingAxisName
    ?? (pair.axis_a === pair.shared_pole.axis_id ? pair.axis_b : pair.axis_a)

  return {
    pairId: pair.pair_id,
    axisA: pair.axis_a,
    axisB: pair.axis_b,
    sharedLabel: plain(pair.shared_pole.label),
    sharedAxisId: pair.shared_pole.axis_id,
    sharedAxisName: pair.shared_pole.axis_name,
    otherAxisName,
    classification: pair.classification,
    direction: pair.direction,
    probesAnswered: pair.probes_answered,
    probeCount: pair.probe_keys.length,
    narrative: pairNarrative(pair, probes),
    anyContradiction: probes.some(p => p.contradictedLabel !== null),
    probes
  }
}
