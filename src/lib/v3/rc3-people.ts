import {original,type Bank} from './bank'
import {BANK_ITEMS} from '../question-bank'
import profiles from '../history/provisional.json'
import roster from '../history/figures.json'
import {rc3Bank,type OrdinaryResponses} from './rc3-profile'

// Compare only identical main prompts, premises, orientation, family and register.
// The old explanatory gloss was removed; these are provisional issue comparisons,
// not evidence for a new whole-profile ranking.
export const historicalItems=(bank:Bank)=>bank.items.filter(q=>rc3Bank.items.some(item=>item.slot===q.slot&&item.claimId===q.claimId)&&BANK_ITEMS.some(b=>
  b.id===q.slot&&b.axis===q.displayFamily&&b.key===q.key&&b.question_type===q.itemType&&
  b.text.split(' In other words,')[0]===q.question&&(b.educational_content??null)===q.premise))

export const comparableHistoricalItems=historicalItems(original)
export const rc3PeopleRoster=roster.map(({name,context,era})=>({name,context,era})).sort((a,b)=>a.name.localeCompare(b.name))
export function rc3People(answers:OrdinaryResponses,includeLimited=false,bank:Bank=original){
  const comparableHistoricalItems=historicalItems(bank)
  return profiles.filter(p=>p.review==='provisional'||p.review==='approved').flatMap(p=>{
    const estimates=p.answers as Record<number,number|undefined>
    const pairs=comparableHistoricalItems.flatMap(q=>{
      const user=answers[q.slot],estimate=estimates[q.slot]
      if(typeof user!=='number'||typeof estimate!=='number'||!Number.isInteger(estimate)||Math.abs(estimate)>2)return []
      if(!p.evidence.some(s=>Object.hasOwn(s.answers,q.slot)))return []
      return [{id:q.slot,axis:q.displayFamily,prompt:q.question+(q.premise?' '+q.premise:''),user,estimate}]
    })
    const ids=new Set(pairs.map(q=>q.id)), evidence=p.evidence.filter(s=>Object.keys(s.answers).some(id=>ids.has(+id)))
    const dimensions=new Set(pairs.map(q=>q.axis)).size,sources=new Set(evidence.map(s=>s.source.split('#')[0])).size
    const eligible=pairs.length>=5&&dimensions>=3&&sources>=2
    if(!pairs.length||(!includeLimited&&!eligible))return []
    return [{name:p.name,context:p.context,era:p.era,pairs,evidence,dimensions,sources,eligible,
      same:pairs.filter(q=>q.user*q.estimate>0).length,
      opposed:pairs.filter(q=>q.user*q.estimate<0).length,
      neutral:pairs.filter(q=>q.user===0||q.estimate===0).length}]
  }).sort((a,b)=>b.pairs.length-a.pairs.length||a.name.localeCompare(b.name))
}

export function rc3PeopleGroups(people:ReturnType<typeof rc3People>){
  const eligible=people.filter(p=>p.eligible)
  return {
    shared:eligible.filter(p=>p.same>0).sort((a,b)=>b.same-a.same||b.same/b.pairs.length-a.same/a.pairs.length||b.sources-a.sources||a.name.localeCompare(b.name)).slice(0,5),
    opposing:eligible.filter(p=>p.opposed>0).sort((a,b)=>b.opposed-a.opposed||b.opposed/b.pairs.length-a.opposed/a.pairs.length||b.sources-a.sources||a.name.localeCompare(b.name)).slice(0,5)
  }
}