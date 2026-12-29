'use client'

import {useState} from 'react'
import {smoothWavePath} from '@/lib/results/smooth-wave'

type Reading={name:string;negative:string;positive:string;conceptual:number;applied:number}
const signed=(value:number)=>(Math.round(value*100)>0?'+':'')+Math.round(value*100)
const series=[['conceptual','Principles','#00776f'],['applied','Applied choices','#613ac7']] as const

export default function HomeComparison({rows}:{rows:Reading[]}){
  const [index,setIndex]=useState(0)
  const active=rows[index]??rows[0]
  if(!active)return <p>No paired readings available.</p>
  const width=rows.length*32
  const y=(score:number)=>120-106*score
  return <div className="ex-detail" style={{color:'#211b37'}}>
    <div className="flex flex-wrap gap-x-6 gap-y-1 font-semibold">
      {series.map(([key,label,color])=><span key={key} style={{color}}>{key==='conceptual'?'●':'◆'} {label}</span>)}
    </div>
    <p className="mt-2 text-sm">Select a belief to compare both scores. Each column has its own scale from −100 to +100.</p>
    <div className="my-4 overflow-x-auto">
      <div className="relative" style={{minWidth:rows.length*29}}>
        <svg className="block w-full" viewBox={'0 0 '+width+' 240'} aria-hidden="true">
          <rect x={index*32} width="32" height="240" rx="6" fill="#e9e3fc"/>
          {[1,.5,0,-.5,-1].map(n=><path key={n} d={'M0 '+y(n)+'H'+width} stroke={n===0?'#aaa2bc':'#e2deec'}/>)}
          {rows.map((r,i)=><path key={i} d={'M'+(16+i*32)+' '+y(r.conceptual)+'V'+y(r.applied)} stroke="#b7aecb" strokeWidth="3"/>)}
          {series.map(([key,,color])=><g key={key} fill={color}>
            <path d={smoothWavePath(rows.map((r,i)=>({x:16+i*32,y:y(r[key])})))} stroke={color} strokeWidth="2.5" fill="none"/>
            {rows.map((r,i)=>key==='conceptual'?<circle key={i} cx={16+i*32} cy={y(r[key])} r="6"/>:<path key={i} d={'M'+(16+i*32)+' '+(y(r[key])-5)+'l5 5 -5 5 -5 -5Z'} stroke="white"/>)}
          </g>)}
        </svg>
        <div className="absolute inset-0 flex">
          {rows.map((r,i)=><button type="button" key={i} className="flex-1 cursor-pointer hover:bg-violet-500/10 focus-visible:outline-offset-[-2px]" aria-label={r.name} aria-pressed={index===i} onClick={()=>setIndex(i)} onFocus={()=>setIndex(i)}/>)}
        </div>
      </div>
    </div>
    <select aria-label="Sample belief" className="min-h-11 w-full rounded-lg border bg-white px-2 font-semibold" value={index} onChange={e=>setIndex(Number(e.target.value))}>
      {rows.map((r,i)=><option key={i} value={i}>{r.name}</option>)}
    </select>
    <div aria-live="polite" className="mt-4">
      <div className="flex flex-wrap gap-x-6 font-semibold">{series.map(([key,label,color])=><span key={key} style={{color}}>{label} {signed(active[key])}</span>)}<span>{Math.round(Math.abs(active.conceptual-active.applied)*100)} points apart</span></div>
      <div className="mt-2 grid grid-cols-2 gap-3 text-sm"><span>−100 · {active.negative}</span><span className="text-right">+100 · {active.positive}</span></div>
    </div>
  </div>
}
