'use client'
import {useSurveyBank} from './SurveyBank'
import {useState} from 'react'
import {AXES} from '@/lib/instrument'
import {rc3DimensionSummary,type OrdinaryResponses,type Rc3Profile} from '@/lib/v3/rc3-profile'

const teal='#087c76', violet='#7952c6', amber='#b65a06'
const show=(v:number|null)=>v===null?'No data':(v>0?'+':'')+Math.round(v*100)
export default function Rc3Answers({answers,profile,onSelect}:{answers:OrdinaryResponses;profile:Rc3Profile;onSelect:(id:string)=>void}){
  const bank=useSurveyBank()
  const [split,setSplit]=useState(false)
  const [focus,setFocus]=useState('C2')
  const groups=Object.values(AXES).map(axis=>({axis,stats:rc3DimensionSummary(axis.id,answers,profile,bank),items:bank.items.filter(q=>q.displayFamily===axis.id)}))
  const {axis,stats}=groups.find(g=>g.axis.id===focus)??groups[0]
  return <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
    <h2 className="text-2xl">Answer by answer</h2>
    <div className="my-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-3 font-mono text-xs"><span style={{color:teal}}>● {split?'Principles':'Overall'}</span>{split&&<span style={{color:amber}}>● Applied choices</span>}</div>
      <select aria-label="Answer chart view" value={split?'split':'all'} onChange={e=>setSplit(e.target.value==='split')} className="max-w-full rounded-lg border bg-white px-3 py-2 text-sm">
        <option value="all">All answers</option><option value="split">Principles vs. applied choices</option>
      </select>
    </div>
    <div className="overflow-x-auto pb-2">
      <div className="relative flex min-w-[700px] pl-10">
        {[-1,-.5,0,.5,1].map(v=><div key={v} style={{top:120-v*110,left:40,right:0}} className="absolute border-t border-slate-200"><span className="absolute -left-10 -top-2 font-mono text-[10px]">{show(v)}</span></div>)}
        {groups.map(({axis:a,items,stats:s})=>{
          const marks=split?[s.conceptual,s.applied]:[s.score]
          return <button type="button" key={a.id} aria-label={a.id+' '+a.name} aria-pressed={focus===a.id} onClick={()=>setFocus(a.id)} className="relative min-w-0 flex-1 hover:bg-violet-50 aria-pressed:bg-violet-100/80">
            <svg className="block h-[240px] w-full" viewBox="0 0 50 240" preserveAspectRatio="none" aria-hidden="true">
              {items.map((q,i)=>{
                const raw=answers[q.slot]
                if(typeof raw!=='number')return null
                const v=raw*q.key/2,x=(i+.5)*50/items.length
                return <line key={q.slot} x1={x} x2={x} y1={v===0?118:120} y2={v===0?122:120-v*110} stroke={v===0?'#64748b':v>0?teal:violet} opacity={focus===a.id?1:.48} strokeWidth={1.25} vectorEffect="non-scaling-stroke"/>
              })}
              {split&&s.conceptual!==null&&s.applied!==null&&<line x1="25" x2="25" y1={120-s.conceptual*110} y2={120-s.applied*110} stroke="#38445a" strokeWidth="2"/>}
              {marks.map((v,i)=>v===null?null:<g key={i} fill={i?amber:teal}>
                <rect x={split?i?24:4:3} y={118-v*110} width={split?22:44} height="4"/>
                <circle cx={split?i?35:15:25} cy={120-v*110} r="4.5" stroke="white" strokeWidth="1.5"/>
              </g>)}
            </svg>
            <span className="font-mono text-xs">{a.id}</span>
          </button>
        })}
      </div>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-y py-4">
      <button className="font-semibold text-violet-900" onClick={()=>onSelect(focus)}>{focus} · {axis.name} ↗</button>
      <span className="text-sm text-teal-800">{split?'Principles '+show(stats.conceptual)+' · Applied '+show(stats.applied):stats.score===null?'No data':(Math.abs(stats.score)<.15?'Near center':stats.score>0?axis.pole_positive:axis.pole_negative)+' '+show(stats.score)}</span>
    </div>
    <p className="mt-3 text-sm text-slate-600">Each bar shows one position answer. Gray ticks mark neutral answers. Gaps mean skipped, unsure or missing. Dots average comparable answers only. {stats.separate>0&&'Some topics in this column are scored separately.'} Select the dimension name to inspect the questions.</p>
  </section>
}
