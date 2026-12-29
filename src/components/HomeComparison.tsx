import Wave from '@/components/results/Wave'
import {AXES} from '@/lib/instrument'
import {rc3Bank,rc3DimensionSummary,type OrdinaryResponses,type Rc3Profile} from '@/lib/v3/rc3-profile'

export default function HomeComparison({answers,profile}:{answers:OrdinaryResponses;profile:Rc3Profile}){
  const groups=Object.values(AXES).map(axis=>({
    axis,stats:rc3DimensionSummary(axis.id,answers,profile),
  }))
  const axes=groups.map(({axis,stats})=>({...axis,axis_id:axis.id,score:stats.score}))
  const ideals=groups.map(({axis,stats})=>({axis_id:axis.id,score:stats.conceptual}))
  const choices=groups.map(({axis,stats})=>({axis_id:axis.id,score:stats.applied}))
  const samples=rc3Bank.items.map(q=>{
    const raw=answers[q.slot]
    return {id:q.slot,axis:q.displayFamily,prompt:q.question,key:q.key,
      applied:q.itemType==='applied',value:typeof raw==='number'?raw:null}
  })
  return <div className="ex-detail" style={{color:'#211d42'}}>
    <Wave axes={axes} ideals={ideals} choices={choices} samples={samples} initialMode="split"/>
  </div>
}
