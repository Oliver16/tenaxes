import {original,type Bank} from './bank'
import {RC3_REVISION,interpretRc3,rc3PriorityReport,type OrdinaryResponses,type PriorityAnswer} from './rc3-profile'

// Canonical RC3 input for a future persisted-result AI adapter. Never uses legacy
// axis averages, imputed responses or proxy historical estimates.
export function buildRc3AnalysisContext(answers:OrdinaryResponses,priority:Record<string,PriorityAnswer|undefined>,seed:string,bank:Bank=original){
  const profile=interpretRc3(answers,bank)
  return {
    revision:RC3_REVISION,
    quality:profile.quality,
    commitments:profile.commitments,
    scopes:profile.scopes,
    bankEdition:bank.edition,questions:bank.items.map(q=>({...q,answer:answers[q.slot]===undefined?'unanswered':answers[q.slot]})),
    priorities:rc3PriorityReport(seed,priority,profile,bank).filter(p=>p.answer!==undefined),
    interpretationBoundaries:[
      'Descriptive direction is not a corroborated commitment.',
      'A principle/application gap is not itself a contradiction.',
      'Skip, not sure, and unanswered are distinct; do not infer motivation or ignorance.',
      'Only direct choices with both exact-linked commitments corroborated establish a scoped value priority.',
      'Do not generalize a one-context exception to a whole worldview.'
    ]
  }
}
