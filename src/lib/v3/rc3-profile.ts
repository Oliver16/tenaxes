import {original,type Bank} from './bank'
import definition from './rc3-definition.json'


import {seededShuffle,seededShuffleSpaced} from '../shuffle'

export const RC3_REVISION = definition.revision
export const RC3_ORDINARY = definition.items.length
export const RC3_PRIORITY = 48
export const RC3_PRIORITY_WORDING = 'v3.0-rc3-priorities-2'
export const RC3_TOTAL = RC3_ORDINARY + RC3_PRIORITY
export const RC3_GATE = { floor: .15, coverage: .70, contextsPerKey: 2, contraryContexts: 2 } as const
export const rc3Bank = definition
export type OrdinaryAnswer = -2|-1|0|1|2|null|'skip'
export type PriorityAnswer = OrdinaryAnswer|'onlyA'|'onlyB'|'reject'
export type OrdinaryResponses = Record<number,OrdinaryAnswer|undefined>
export type Direction = -1|0|1
export type EvidenceStatus = 'backed'|'weak'|'mixed'|'insufficient'|'descriptive'
type Item = Bank["items"][number]
type Scope = typeof definition.scopes[number]
type Root = typeof definition.roots[number]
export type Evidence = {
  id:string; name:string; positive:string; negative:string; score:number|null;
  observed:number; total:number; unsure:number; skipped:number; contexts:number;
  positiveContexts:number; negativeContexts:number; keyMeans:[number|null,number|null];
  conceptual:number|null; applied:number|null; gap:number|null;
  descriptiveDirection:Direction; supportedDirection:Direction; status:EvidenceStatus;
  reasons:string[]; exceptions:string[]; contraryScopes:string[]; scopes:string[];
  disposition?:string; boundary?:string;
}

const scopeOwners=new Map(definition.roots.flatMap(r=>r.scopes.map(s=>[s,r.id] as const)))
const isNumeric=(v:unknown):v is -2|-1|0|1|2=>typeof v==='number'&&[-2,-1,0,1,2].includes(v)
type Reading = {z:number,w:number}
const mean=(x:Reading[])=>x.length?x.reduce((n,r)=>n+r.z*r.w,0)/x.reduce((n,r)=>n+r.w,0):null
const direction=(x:number|null, floor=RC3_GATE.floor):Direction=>x===null?0:x>=floor?1:x<=-floor?-1:0
function stats(items:Item[], answers:OrdinaryResponses){
  const plus:Reading[]=[],minus:Reading[]=[],conceptual:Reading[]=[],applied:Reading[]=[]
  const cp=new Set<string>(),cn=new Set<string>(),ctx=new Set<string>(),kp=new Set<number>(),ka=new Set<number>()
  let unsure=0,skipped=0
  for(const q of items){
    const r=answers[q.slot]
    if(r===null){unsure++;continue} if(r==='skip'){skipped++;continue} if(!isNumeric(r))continue
    const z={z:r*q.key/2,w:q.weight??1};ctx.add(q.contextFamily)
    if(q.key===1){plus.push(z);cp.add(q.contextFamily)}else{minus.push(z);cn.add(q.contextFamily)}
    if(q.itemType==='conceptual'){conceptual.push(z);kp.add(q.key)}else{applied.push(z);ka.add(q.key)}
  }
  const observed=plus.length+minus.length, score=mean([...plus,...minus]), keyMeans:[number|null,number|null]=[mean(plus),mean(minus)]
  const c=mean(conceptual),a=mean(applied)
  return {observed,total:items.length,unsure,skipped,score,contexts:ctx.size,positiveContexts:cp.size,negativeContexts:cn.size,
    keyMeans,conceptual:c,applied:a,gap:conceptual.length>=2&&applied.length>=2&&kp.size===2&&ka.size===2&&c!==null&&a!==null?a-c:null}
}
function evaluate(id:string,name:string,positive:string,negative:string,scopes:string[],answers:OrdinaryResponses,scopeItems:Map<string,Item[]>,root?:Root):Evidence{
  const items=scopes.flatMap(s=>scopeItems.get(s)??[]),s=stats(items,answers)
  const d=direction(s.score),p=direction(s.keyMeans[0]),n=direction(s.keyMeans[1]),reasons:string[]=[]
  const structural=stats(items,Object.fromEntries(items.map(q=>[q.slot,0])))
  const ineligible=structural.positiveContexts<RC3_GATE.contextsPerKey||structural.negativeContexts<RC3_GATE.contextsPerKey||root?.disposition==='Revise/withhold'
  const enough=s.observed>=Math.ceil(RC3_GATE.coverage*s.total)&&s.positiveContexts>=RC3_GATE.contextsPerKey&&s.negativeContexts>=RC3_GATE.contextsPerKey
  let supported:Direction=0,status:EvidenceStatus='weak'
  const children=scopes.map(id=>({id,...stats(scopeItems.get(id)??[],answers)}))
  const opposition=d?children.filter(c=>direction(c.score)===-d):children.filter(c=>direction(c.score)!==0&&children.some(other=>direction(other.score)===-direction(c.score)))
  const contraryScopes=opposition.filter(c=>c.contexts>=RC3_GATE.contraryContexts).map(c=>c.id)
  const exceptions=opposition.filter(c=>c.contexts<RC3_GATE.contraryContexts).map(c=>c.id)
  if(ineligible){status='descriptive';reasons.push(root?.disposition==='Revise/withhold'?'This grouping needs further scope review; its narrower positions remain visible.':'Not enough independently worded contexts to establish this specific commitment.')}
  else if(!enough){status='insufficient'; if(s.observed<Math.ceil(RC3_GATE.coverage*s.total))reasons.push('Too few numeric responses for corroboration.');if(s.positiveContexts<2||s.negativeContexts<2)reasons.push('One wording direction has fewer than two observed contexts.')}
  else if(p&&n&&p!==n){status='mixed';reasons.push('The two wording directions point different ways.')}
  else if(p&&p===n){
    const blockers=scopes.length>1?children.filter(c=>c.contexts>=2&&direction(c.score)===-p):[]
    if(blockers.length){status='mixed';reasons.push('At least two contexts within a narrower scope lean the other way.')}
    else{status='backed';supported=p}
  }else{status='weak';reasons.push(p||n?'One wording direction supports a position; the other does not establish it.':'Neither wording direction establishes a consistent position.')}
  if(s.gap!==null&&Math.abs(s.gap)>=.30)reasons.push('Principle and applied readings differ; inspect the cases and their stakes.')
  return {id,name,positive,negative,...s,descriptiveDirection:d,supportedDirection:supported,status,reasons,exceptions,contraryScopes,scopes,disposition:root?.disposition,boundary:root?.boundary}
}
export function interpretRc3(answers:OrdinaryResponses,bank:Bank=original){
 const scopeItems=new Map<string,Item[]>()
 for(const q of bank.items){
  const list=scopeItems.get(q.claimId)??[]
  list.push(q)
  scopeItems.set(q.claimId,list)
 }
  const scopes=definition.scopes.map(s=>evaluate(s.id,s.id,s.positive,s.negative,[s.id],answers,scopeItems))
  const commitments=definition.roots.map(r=>evaluate(r.id,r.name,r.positive,r.negative,r.scopes,answers,scopeItems,r))
  const covered=new Set(definition.roots.flatMap(r=>r.scopes))
  const unpooled=scopes.filter(s=>!covered.has(s.id))
  const numeric=bank.items.map(q=>answers[q.slot]).filter(isNumeric)
  const allSame=numeric.length>0&&numeric.every(v=>v===numeric[0])
  const agree=numeric.filter(v=>v>0).length
  return {revision:RC3_REVISION,commitments,scopes,unpooled,quality:{observed:numeric.length,total:bank.items.length,unsure:bank.items.filter(q=>answers[q.slot]===null).length,skipped:bank.items.filter(q=>answers[q.slot]==='skip').length,agree,allSame}}
}
export type Rc3Profile=ReturnType<typeof interpretRc3>
// Display-family membership is not always evidence of the family's named pole.
// These distinct claims remain visible in the drill-down, not in its summary mean.
const separateAxisScopes=new Set([
  'econ.worker_voice','econ.bargaining','econ.fiscal',
  'membership.admission','membership.refugee_need','membership.naturalization','membership.deportation','membership.birthright',
  'nature.habitat','nature.animal','nature.climate','ethics.universalism','democracy.legitimacy',
])
export function rc3DimensionSummary(family:string,answers:OrdinaryResponses,profile:Rc3Profile,bank:Bank=original){
  const items=bank.items.filter(q=>q.displayFamily===family&&!separateAxisScopes.has(q.claimId))
  const scoped=profile.scopes.filter(s=>items.some(q=>q.claimId===s.id))
  const directions=scoped.filter(s=>s.observed>0).map(s=>s.descriptiveDirection)
  return {...stats(items,answers),mixed:directions.includes(1)&&directions.includes(-1),
    separate:profile.scopes.filter(s=>definition.scopes.some(d=>d.id===s.id&&d.displayFamily===family)&&separateAxisScopes.has(s.id)).length}
}
export function rc3Alignment(profile:Rc3Profile,answers:OrdinaryResponses,bank:Bank=original){
  const comparable=profile.commitments.filter(e=>{
    if(e.gap===null||e.disposition==='Revise/withhold')return false
    const items=bank.items.filter(q=>e.scopes.includes(q.claimId))
    return ['conceptual','applied'].every(type=>{
      const register=items.filter(q=>q.itemType===type)
      return register.length>0&&register.filter(q=>isNumeric(answers[q.slot])).length/register.length>=.5
    })
  })
  const dimensions=new Set(comparable.flatMap(e=>definition.scopes.filter(s=>e.scopes.includes(s.id)).map(s=>s.displayFamily))).size
  const count=comparable.length
  const rms=count?Math.sqrt(comparable.reduce((sum,e)=>sum+e.gap!**2,0)/count):null
  const largest=count?Math.max(...comparable.map(e=>Math.abs(e.gap!))):null
  const signal=count?Math.sqrt(comparable.reduce((sum,e)=>sum+(e.conceptual!**2+e.applied!**2)/2,0)/count):0
  const rating=dimensions>=12&&rms!==null&&largest!==null&&(signal>=.3||largest>=.75)
    ?Math.min(Math.round(100*(1-rms/2)),largest>=.75?81:largest>=.5?89:100):null
  const label=rating===null?'Insufficient comparable evidence':rating>=90?'Highly aligned':rating>=82?'Broadly aligned':rating>=65?'Mixed alignment':'Different under constraint'
  return {rating,label,count,dimensions,rms,largest}
}
export type PatternTerm={id:string;direction:-1|1;source?:string;locator?:string;justification?:string}
export type Rc3Pattern={id:string;name:string;summary:string;terms:PatternTerm[];scope:string;status:'candidate'|'approved'}
export function evaluatePatterns(profile:Rc3Profile,patterns:Rc3Pattern[],includeCandidate=false){
  const ev=new Map([...profile.scopes,...profile.commitments].map(x=>[x.id,x]))
  const evaluations=patterns.filter(p=>includeCandidate||p.status==='approved').map(pattern=>{
    const terms=pattern.terms.map(t=>{const e=ev.get(t.id);return {...t,status:!e?'unobservable':e.supportedDirection===t.direction?'supported':e.supportedDirection===-t.direction?'contrary':e.status,evidence:e}})
    return {pattern,terms,possible:terms.length>=2&&terms.every(t=>t.evidence?.descriptiveDirection===t.direction&&t.evidence.status!=='mixed'&&t.evidence.observed>=Math.ceil(RC3_GATE.coverage*t.evidence.total))&&terms.some(t=>t.status!=='supported'),qualified:terms.length>=2&&new Set(terms.map(t=>t.id)).size===terms.length&&terms.every(t=>t.status==='supported')}
  })
  const qualified=evaluations.filter(e=>e.qualified)
  const unit=(t:PatternTerm)=>(['econ.bargaining','econ.worker_voice'].includes(t.id)?'workplace-power':scopeOwners.get(t.id)??t.id)+':'+t.direction
  let best=0,minimum=0,sets:string[][]=[[]]
  function visit(start:number,selected:string[],covered:Set<string>){
    if(covered.size>best||(covered.size===best&&selected.length<minimum)){best=covered.size;minimum=selected.length;sets=[selected]}
    else if(covered.size===best&&selected.length===minimum&&selected.length)sets.push(selected)
    if(selected.length===3)return
    for(let i=start;i<qualified.length;i++){const q=qualified[i],next=new Set([...covered,...q.pattern.terms.map(unit)]);if(next.size>covered.size)visit(i+1,[...selected,q.pattern.id],next)}
  }
  visit(0,[],new Set())
  return {evaluations,selected:sets[0],alternatives:sets,coverage:best}
}

export type PriorityPrompt={id:string;source:string;kind:'agenda'|'direct';topic:string;stem:string;left:string;right:string;reversed:boolean}
export function rc3Order(seed:string,bank:Bank=original){return seededShuffleSpaced([...bank.items],seed,q=>q.displayFamily)}
export function rc3PrioritySchedule(seed:string,bank:Bank=original):PriorityPrompt[]{
  const groups=Array.from({length:12},(_,i)=>bank.prompts.filter(s=>s.mapping?.family===i+1))
  const chosen=groups.flatMap((g,i)=>seededShuffle(g,seed+'family'+i).slice(0,2))
  const make=(s:typeof chosen[number],kind:'agenda'|'direct'):PriorityPrompt=>{
    const p=kind==='agenda'?bank.prompts.find(q=>q.id===s.mapping!.agendaId)!:s, reversed=seededShuffle([true,false],seed+kind+s.id)[0]
    return {id:(kind==='agenda'?'U':'D')+s.id+(reversed?'r':''),source:s.id,kind,topic:p.topic,
      stem:p.stem,
      left:reversed?p.right:p.left,right:reversed?p.left:p.right,reversed}
  }
  return [...seededShuffle(chosen,seed+'agenda').map(s=>make(s,'agenda')),...seededShuffle(chosen,seed+'direct').map(s=>make(s,'direct'))]
}
export function rc3PriorityReport(seed:string,answers:Record<string,PriorityAnswer|undefined>,profile:Rc3Profile,bank:Bank=original){
  const scopes=new Map(profile.scopes.map(s=>[s.id,s]))
  return rc3PrioritySchedule(seed,bank).map(p=>{
    const mapping=bank.prompts.find(s=>s.id===p.source)!.mapping!,a=answers[p.id]
    const normalized=p.reversed?(typeof a==='number'?-a:a==='onlyA'?'onlyB':a==='onlyB'?'onlyA':a):a
    const options=[mapping.left,mapping.right]
    const exact=options.every(o=>o?.relationship==='exact')
    const initial=original.prompts.find(s=>s.id===p.source)!
    const direct=bank.prompts.find(s=>s.id===p.source)!
    const revised=direct.left!==initial.left||direct.right!==initial.right||direct.stem!==initial.stem||JSON.stringify(mapping)!==JSON.stringify(initial.mapping)
    const bothBacked=p.kind==='direct'&&exact&&options.every(l=>{return l&&scopes.get(l.claimId)?.supportedDirection===l.direction})
    return {...p,revised,answer:a,normalized,exact,bothBacked,chosen:typeof a==='number'&&a!==0?(a>0?p.left:p.right):null}
  })
}

type PriorityReading=ReturnType<typeof rc3PriorityReport>[number]
export function rc3ConflictOrder(rows:PriorityReading[],illustrative=false){
  const resolved=(p:PriorityReading)=>typeof p.normalized==='number'&&p.normalized!==0
  const unsettled=(p:PriorityReading|undefined)=>p?.normalized===0||p?.normalized==='reject'
  return rows.filter(p=>p.kind==='direct').map(d=>{
    const a=rows.find(p=>p.source===d.source&&p.kind==='agenda')
    const changed=!!a&&typeof a.normalized==='number'&&typeof d.normalized==='number'&&a.normalized*d.normalized<0
    const backed=!illustrative&&d.bothBacked&&resolved(d)
    const rank=backed&&changed?0:changed?1:unsettled(d)||unsettled(a)?2:backed?3:resolved(d)?4:5
    const reason=backed&&changed?'Both views established · Priority changed':changed?'Priority changed between contexts':unsettled(d)||unsettled(a)?'Equal priority or neither option works':backed?'Both views established · One took precedence':resolved(d)?'One value took precedence':'No directional choice'
    return {d,a,changed,rank,reason}
  }).sort((x,y)=>x.rank-y.rank||Math.abs(typeof y.d.normalized==='number'?y.d.normalized:0)-Math.abs(typeof x.d.normalized==='number'?x.d.normalized:0)||x.d.source.localeCompare(y.d.source))
}
