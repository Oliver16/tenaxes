import {selectPatterns,direction,evaluatePatternEvidence,type PatternEvidence} from './pattern-evidence'
import {rc3CandidatePatterns} from './rc3-catalog'

// Short captions for the demo only. The full two-position definition stays available on tap.
const captions:Record<string,string>={
  continuity_gradualism:'Traditionalist',
  federal_constitutionalist:'Federalist',
  devolved_direct_democracy:'Localist',
  workplace_democracy:'Labor Advocate',
  intrinsic_habitat_conservation:'Conservationist',
  objective_value_pluralism:'Value Pluralist',
  democratic_technical_delegation:'Delegation Advocate',
  judicial_entrenchment:'Constitutionalist',
  private_ownership_free_expression:'Market Liberal',
}


export type DemoTopic=PatternEvidence & {slider:number}
type Edit={values:(number|null)[];recent:number[]}

export function homeMatches(topics:DemoTopic[],edit?:Edit|null){
  const moved=new Set(edit?.recent)
  const ev=new Map(topics.map(topic=>{
    if(!edit||!moved.has(topic.slider))return [topic.id,topic] as const
    const score=(edit.values[topic.slider]??0)/100
    // This is an explicit hypothetical direction, never respondent evidence.
    const side=direction(score)
    return [topic.id,{...topic,score,descriptiveDirection:side,supportedDirection:side,
      status:side?'backed' as const:'weak' as const}] as const
  }))
  const ranked=evaluatePatternEvidence(ev,rc3CandidatePatterns,true)
    .filter(entry=>entry.qualified)
    .map(({pattern,terms,qualified})=>{
      const magnitudes=terms.map(t=>Math.abs(t.evidence!.score!))
      const recent=Math.min(...terms.map(t=>{
        const rank=edit?.recent.indexOf(t.evidence!.slider)??-1
        return rank<0?Infinity:rank
      }))
      return {pattern,qualified,recent,id:pattern.id,label:captions[pattern.id],summary:pattern.summary,
        name:pattern.name,minimum:Math.min(...magnitudes),maximum:Math.max(...magnitudes)}
    })
    .sort((a,b)=>b.minimum-a.minimum||b.maximum-a.maximum||a.recent-b.recent||a.name.localeCompare(b.name))
  const {selected}=selectPatterns(ranked,id=>ev.get(id)?.slider.toString())
  return ranked.filter(m=>selected.includes(m.id)).map(({id,label,summary})=>({id,label,summary}))
}

export function heroEgg(values:(number|null)[]){
  if(values.every(v=>(v??0)===0)&&values.some(v=>v===0))return 'Nothing Burger'
  if(values.every(v=>v===100)||values.every(v=>v===-100))return 'Smooth Brain'
  return null
}
