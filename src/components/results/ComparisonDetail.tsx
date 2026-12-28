'use client'

import {useState} from 'react'
import {AXES,type AxisId} from '@/lib/instrument'

const labels=['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']
type Pair={id:number,axis:string,prompt:string,user:number,estimate:number}
type Source={source:string,period:string,basis:string,reason:string,answers:Record<string,unknown>}
const gap=(p:Pair)=>Math.abs(p.user-p.estimate)

export default function ComparisonDetail({pairs,sources=[],name,opposing=false}:{opposing?:boolean,pairs:Pair[],sources?:Source[],name:string}){
  const [dimension,setDimension]=useState('')
  const [filter,setFilter]=useState(-1)
  const [index,setIndex]=useState(0)
  const dimensions=Array.from(new Set(pairs.map(p=>p.axis)))
  const pool=pairs.filter(p=>!dimension||p.axis===dimension)
  const groups=['Exact match','One step apart','2+ steps apart']
  const counts=groups.map((_,i)=>pool.filter(p=>Math.min(2,gap(p))===i).length)
  const rows=pool.filter(p=>filter<0||Math.min(2,gap(p))===filter).sort((a,b)=>gap(b)-gap(a)||a.id-b.id)
  const item=rows[index]??rows[0]
  if(!item)return null
  const evidence=sources.filter(s=>Object.hasOwn(s.answers,item.id))
  return <div className="compare-detail">
    <div className="compare-tools">
      <select aria-label="Compare by dimension" value={dimension} onChange={e=>{setDimension(e.target.value);setFilter(-1);setIndex(0)}}>
        <option value="">All dimensions ({dimensions.length})</option>
        {dimensions.map(id=><option key={id} value={id}>{AXES[id as AxisId]?.name??id} ({pairs.filter(p=>p.axis===id).length})</option>)}
      </select>
      <span>{pool.length} {opposing?"opposing answers":"shared answers"}</span>
    </div>
    {!opposing && <><div className="compare-strip" aria-hidden>{counts.map((n,i)=><span key={i} style={{flex:n}}/>)}</div>
    <div className="compare-groups">{groups.map((label,i)=><button key={label} disabled={!counts[i]} aria-pressed={filter===i} onClick={()=>{setFilter(filter===i?-1:i);setIndex(0)}}>
      <b>{counts[i]}</b> {label}</button>)}</div></>}
    <article aria-live="polite">
      <div className="compare-tools"><span>{AXES[item.axis as AxisId]?.name??item.axis}</span>
        <div><button aria-label="Previous comparison" disabled={index===0} onClick={()=>setIndex(index-1)}>&larr;</button> {index+1} / {rows.length} <button aria-label="Next comparison" disabled={index>=rows.length-1} onClick={()=>setIndex(index+1)}>&rarr;</button></div>
      </div>
      <h4>{item.prompt}</h4>
      <div className="compare-answers">
        <div>You<strong>{labels[item.user+2]}</strong></div>
        <div>{name} (estimate)<strong>{labels[item.estimate+2]}</strong></div>
      </div>
      {evidence.length>0&&<details open={opposing} key={item.id}><summary>Why this estimate? ({evidence.length})</summary>
        {evidence.map((s,i)=><p key={i}><a href={s.source} target="_blank" rel="noreferrer">{s.period} &middot; {s.basis} &#8599;</a> {s.reason}</p>)}
      </details>}
    </article>
  </div>
}
