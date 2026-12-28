import {BANK_ITEMS,BANK_VERSION} from '../question-bank'
import {AXES} from '../instrument'

type Evidence={source:string,period:string,basis:string,reason:string,answers:Record<string,number|undefined>}
type Answers = Record<number,number|null|undefined>
type Candidate = {
  name:string
  context:string
  era:string
  answers:Answers
  review:string
  evidence?:Evidence[]
}

export function historicalCoverage(responses:Answers, version:string|null, pool:Candidate[], preview=false,provisional=false) {
  if (version !== BANK_VERSION || version !== 'v2.2') return []
  return pool.flatMap(person=>{
    if (person.review !== 'approved' && !(provisional && person.review==='provisional') && !(preview && person.review==='pending')) return []
    const shared = BANK_ITEMS.flatMap(({id,axis})=>{
      const user = responses[id], estimate = person.answers[id]
      if (typeof user!=='number' || typeof estimate!=='number' ||
          !Number.isInteger(user) || !Number.isInteger(estimate) ||
          Math.abs(user)>2 || Math.abs(estimate)>2) return []
      return [{id,axis,user,estimate,gap:Math.abs(user-estimate)}]
    })
    const byAxis = new Map<string,number[]>()
    for(const pair of shared) {
      const gaps=byAxis.get(pair.axis)??[]
      gaps.push(pair.gap)
      byAxis.set(pair.axis,gaps)
    }
    const dimensions=byAxis.size
    const supported=[...byAxis.values()].filter(gaps=>gaps.length>=2)
    const ids=new Set(shared.map(q=>q.id))
    const sources=new Set(person.evidence?.filter(row=>Object.keys(row.answers).some(id=>ids.has(+id))).map(row=>row.source.split('#')[0]))
    if(shared.length<5 || dimensions<3 || sources.size<2) return []
    const strict=shared.length>=24 && dimensions>=8 && supported.length>=6 && sources.size>=5
    const meanGap=strict
      ? supported.reduce((sum,gaps)=>sum+gaps.reduce((a,b)=>a+b,0)/gaps.length,0)/supported.length
      : null
    return [{...person,shared,dimensions,similarity:meanGap===null?null:100-25*meanGap,
      scoredDimensions:strict?supported.length:0,sourceCount:sources.size}]
  })
}

export function historyTiers(responses:Answers, version:string|null, pool:Candidate[], preview=false,provisional=false) {
  const covered=historicalCoverage(responses,version,pool,preview,provisional)
  const strict=covered.flatMap(m=>m.similarity===null?[]:[{...m,similarity:m.similarity}])
    .sort((a,b)=>b.similarity-a.similarity || b.shared.length-a.shared.length || a.name.localeCompare(b.name))
  const topics=covered.filter(m=>m.similarity===null).sort((a,b)=>a.name.localeCompare(b.name))
  return {strict,topics}
}


export type Match=ReturnType<typeof historyTiers>['strict'][number]
export function opposition(match: Match) {
  const counts = new Map<string, number>()
  const directional = match.shared.filter(p=>p.user!==0 && p.estimate!==0)
  for(const p of directional) counts.set(p.axis,(counts.get(p.axis)??0)+1)
  const comparable = directional.filter(p=>(counts.get(p.axis)??0)>=2)
  const opposed = comparable.filter(p=>p.user*p.estimate<0)
    .sort((a,b)=>b.gap-a.gap || a.id-b.id)
  const issues = Object.values(AXES).flatMap(axis=>{
    const n=opposed.filter(p=>p.axis===axis.id).length
    return n ? [{name:axis.name,n,total:counts.get(axis.id)!}] : []
  }).sort((a,b)=>b.n-a.n || a.total-b.total)
  if(comparable.length<12 || opposed.length<3 || issues.length<2)return null
  // Equal influence per supported dimension. Add one observation on
  // each side so a 2/2 split carries less evidence than 8/8.
  const supported=[...counts.entries()].filter(([,n])=>n>=2)
  if(supported.length<4)return null
  const score=supported.reduce((sum,[axis,n])=>sum+
    (1+opposed.filter(p=>p.axis===axis).length)/(n+2),0)/supported.length
  if(score<.5-1e-10)return null
  return {opposed,issues,total:comparable.length,rate:opposed.length/comparable.length,score,dimensions:supported.length}
}

export function peopleGroups(matches:Match[]) {
  const closest=matches.slice(0,5)
  const opposing=matches.flatMap(match=>{
    const split=opposition(match)
    return split ? [{match,split}] : []
  }).sort((a,b)=>b.split.score-a.split.score || b.split.opposed.length-a.split.opposed.length ||
    b.split.issues.length-a.split.issues.length || a.match.name.localeCompare(b.match.name)).slice(0,5)
  return {closest,opposing}
}

export function drivers(match: Match) {
  return Object.values(AXES).flatMap(axis=>{
    const pairs=match.shared.filter(p=>p.axis===axis.id)
    if(pairs.length<2)return []
    const score=100-25*pairs.reduce((sum,p)=>sum+p.gap,0)/pairs.length
    return [{axis:axis.id,name:axis.name,count:pairs.length,score}]
  }).sort((a,b)=>b.score-a.score||b.count-a.count)
}

// Evidence uses stable bank slots. Live database row IDs differ by bank.
export function answersBySlot(questions:Pick<import('../database.types').QuestionWithLinks,'id'|'display_order'|'axis_id'|'text'|'key'|'question_type'>[], responses:Answers):Answers{
  const slots=new Map(BANK_ITEMS.map(q=>[q.order,q]))
  const mapped:Answers={}
  for(const q of questions){
    const item=slots.get(q.display_order)
    if(!item||item.axis!==q.axis_id||item.key!==q.key||item.text!==q.text||item.question_type!==q.question_type)continue
    if(Object.prototype.hasOwnProperty.call(mapped,item.id))return {}
    mapped[item.id]=responses[q.id]
  }
  return mapped
}
