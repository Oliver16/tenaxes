import type {Direction,Evidence,Rc3Pattern,PatternTerm} from './rc3-profile'

export const RC3_GATE = { floor: .15, coverage: .70, contextsPerKey: 2, contraryContexts: 2 } as const
export const direction=(x:number|null, floor=RC3_GATE.floor):Direction=>x===null?0:x>=floor?1:x<=-floor?-1:0

export type PatternEvidence=Pick<Evidence,'id'|'score'|'supportedDirection'|'descriptiveDirection'|'observed'|'total'|'status'>

// The same definition checks run for reports and the interactive demonstration.
export function evaluatePatternEvidence<T extends PatternEvidence>(
  ev:ReadonlyMap<string,T>,patterns:Rc3Pattern[],includeCandidate=false
){
  return patterns.filter(p=>includeCandidate||p.status==='approved').map(pattern=>{
    const terms=pattern.terms.map(t=>{const e=ev.get(t.id);return {...t,status:!e?'unobservable':e.supportedDirection===t.direction?'supported':e.supportedDirection===-t.direction?'contrary':e.status,evidence:e}})
    return {pattern,terms,possible:terms.length>=2&&terms.every(t=>t.evidence?.descriptiveDirection===t.direction&&t.evidence.status!=='mixed'&&t.evidence.observed>=Math.ceil(RC3_GATE.coverage*t.evidence.total))&&terms.some(t=>t.status!=='supported'),qualified:terms.length>=2&&new Set(terms.map(t=>t.id)).size===terms.length&&terms.every(t=>t.status==='supported')}
  })
}

export function selectPatterns(evaluations:{qualified:boolean;pattern:Rc3Pattern}[],owner:(id:string)=>string|undefined){
  const qualified=evaluations.filter(e=>e.qualified)
  const unit=(t:PatternTerm)=>(['econ.bargaining','econ.worker_voice'].includes(t.id)?'workplace-power':owner(t.id)??t.id)+':'+t.direction
  let best=0,minimum=0,sets:string[][]=[[]]
  function visit(start:number,selected:string[],covered:Set<string>){
    if(covered.size>best||(covered.size===best&&selected.length<minimum)){best=covered.size;minimum=selected.length;sets=[selected]}
    else if(covered.size===best&&selected.length===minimum&&selected.length)sets.push(selected)
    if(selected.length===3)return
    for(let i=start;i<qualified.length;i++){const q=qualified[i],next=new Set([...covered,...q.pattern.terms.map(unit)]);if(next.size>covered.size)visit(i+1,[...selected,q.pattern.id],next)}
  }
  visit(0,[],new Set())
  return {selected:sets[0],alternatives:sets,coverage:best}
}
