import {rc3Order,rc3PrioritySchedule,RC3_REVISION,RC3_PRIORITY_WORDING,RC3_TOTAL,type OrdinaryResponses,type PriorityAnswer} from './rc3-profile'
export type Submission={revision:string;priorityWording:string;seed:string;index:number;ordinary:OrdinaryResponses;priority:Record<string,PriorityAnswer|undefined>}
export const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s)
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const valid=new Set<unknown>([-2,-1,0,1,2,null,'skip'])
export function parseSubmission(v:unknown):Submission|null{
  if(!object(v)||v.revision!==RC3_REVISION||v.priorityWording!==RC3_PRIORITY_WORDING||!uuid(v.seed)||v.index!==RC3_TOTAL)return null
  const {seed,ordinary,priority}=v
  if(!object(ordinary)||!object(priority))return null
  const questions=rc3Order(seed),schedule=rc3PrioritySchedule(seed)
  if(Object.keys(ordinary).length!==questions.length||Object.keys(priority).length!==schedule.length)return null
  if(!questions.every(q=>Object.hasOwn(ordinary,q.slot)&&valid.has(ordinary[q.slot])))return null
  if(!schedule.every(p=>Object.hasOwn(priority,p.id)&&(valid.has(priority[p.id])||['onlyA','onlyB','reject'].includes(priority[p.id] as string))))return null
  return {revision:RC3_REVISION,priorityWording:RC3_PRIORITY_WORDING,seed,index:RC3_TOTAL,ordinary:ordinary as OrdinaryResponses,priority:priority as Submission['priority']}
}
