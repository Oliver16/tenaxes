'use client'

import ComparisonDetail from './ComparisonDetail'
type Evidence = {source:string,period:string,reason:string,basis:string,answers:Record<string,number|undefined>}
import { useState } from 'react'
import Link from 'next/link'
import {signed, type Dimension, type Sample} from '@/lib/results/wave'

type Score = {axis_id:string;score:number|null}
export type WaveProps = {
  initialMode?: "answers" | "split"
  axes: (Omit<Dimension,'score'> & Score)[], ideals: Score[], choices: Score[], session?:string,
  samples: Sample[], comparisons?: {name:string, topicOnly?:boolean, evidence?:Evidence[], answers:Record<number,number|null|undefined>}[]
}

export default function Wave({axes,ideals,choices,session,samples,initialMode="answers",comparisons=[]}:WaveProps) {
  const [mode,setMode]=useState<string>(initialMode)
  const [focus,setFocus]=useState('')
  const person=comparisons.find(p=>p.name===mode)
  const grouped=axes.map(axis=>{
    const points=samples.filter(q=>q.axis===axis.axis_id)
    const pairs=points.filter(q=>q.value!==null && typeof person?.answers[q.id]==='number')
    const mean=(other:boolean)=>pairs.length ? pairs.reduce((sum,q)=>sum+q.key*(other?person!.answers[q.id]!:q.value!),0)/(2*pairs.length):undefined
    const a=person?mean(false):mode==='split'?ideals.find(s=>s.axis_id===axis.axis_id)?.score:axis.score
    const b=person?mean(true):mode==='split'?choices.find(s=>s.axis_id===axis.axis_id)?.score:undefined
    return {axis,points,pairs,a:a??undefined,b:b??undefined}
  })
  const ranked=grouped.filter(g=>g.a!==undefined).sort((x,y)=>Math.abs(y.a!-(y.b??0))-Math.abs(x.a!-(x.b??0)))
  const selected=grouped.find(g=>g.axis.axis_id===focus)??ranked[0]??grouped[0]
  if (!selected) return null
  const {axis,a,b}=selected
  const split=mode!=='answers'
  const format=(n?:number)=>n===undefined?'—':signed(n)
  const label=(n?:number)=>n===undefined?'No data':Math.abs(n)<.005?'Balanced':n<0?axis.pole_negative:axis.pole_positive
  return <div className="wave">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
        <span className="text-cyan-200">● {person?'You':split?'Principles':'Overall'}</span>
        {split && <span className="text-amber-200">◆ {person?.name??'Applied choices'}</span>}
        {person && <span>{grouped.reduce((n,g)=>n+g.pairs.length,0)} shared questions</span>}
      </div>
      <select aria-label="Compare profile" className="max-w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white" value={mode} onChange={e=>{setMode(e.target.value);setFocus('')}}>
        <option value="answers">All answers</option>
        <option value="split">Principles vs. applied choices</option>
        {[false,true].map(topicOnly=>{
          const group=comparisons.filter(p=>!!p.topicOnly===topicOnly)
          return group.length?<optgroup key={String(topicOnly)} label={(topicOnly?'Shared issues only':'Profile comparisons')+' ('+group.length+')'}>
            {group.map(p=><option key={p.name}>{p.name}</option>)}
          </optgroup>:null
        })}
      </select>
    </div>

    {person?.topicOnly && <p role="status" className="mt-3 rounded-lg border border-amber-300/30 bg-amber-300/5 p-3 text-sm text-amber-200">
      Shared issues only. There’s too little evidence for an overall score. Select a column to see how many answers it represents.
    </p>}
    <div className="mt-6 flex gap-2">
      <div aria-hidden className="flex h-48 flex-col justify-between text-right font-mono text-[10px] text-slate-400 sm:h-64"><span>+100</span><span>+50</span><span>0</span><span>−50</span><span>−100</span></div>
      <div className="relative flex min-w-0 flex-1">
        {[0,25,50,75,100].map(y=><div key={y} style={{top:y*.9+5+'%'}} className={`pointer-events-none absolute inset-x-0 h-px ${y===50?'bg-slate-500':'bg-slate-800'}`}/>)}
        {grouped.map(g=>{
          const id=g.axis.axis_id
          const active=g===selected
          return <button key={id} title={g.axis.name} aria-label={g.axis.name+' '+format(g.a)+(split?' vs '+format(g.b):'')}
            aria-pressed={active} onClick={()=>setFocus(id)} onMouseEnter={()=>setFocus(id)} onFocus={()=>setFocus(id)}
            className="relative min-w-0 flex-1 border-r border-white/5 aria-pressed:bg-cyan-300/10">
            <svg aria-hidden viewBox="0 0 100 200" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {!split && g.points.map((q,i)=>{
                const v=q.value===null?null:q.value*q.key
                const w=96/g.points.length
                return v===null?null:<rect key={q.id} x={2+i*w} y={v===0?98:100-Math.max(0,v*45)} width={w*.72} height={Math.max(4,Math.abs(v)*45)} fill={v<0?'var(--rating-low,#b193ff)':'var(--rating-high,#55efe0)'} opacity={active?1:.48}/>
              })}
              {g.a!==undefined && <rect x="5" width="90" y={98-90*g.a} height="4" fill="var(--principle,#adfff8)"/>}
              {split && g.b!==undefined && <rect x="5" width="90" y={98-90*g.b} height="4" fill="var(--applied,#ffce75)"/>}
              {split && g.a!==undefined && g.b!==undefined && <path d={`M50 ${100-90*g.a}V${100-90*g.b}`} stroke="var(--connector,#e1eaff)" strokeWidth="3"/>}
            </svg>
            {g.a!==undefined && <span style={{top:50-45*g.a+'%'}} className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-100 shadow-[0_0_10px_#58f5ee]"/>}
            {g.b!==undefined && <span style={{top:50-45*g.b+'%'}} className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-slate-900 bg-amber-200"/>}
            <span className="absolute inset-x-0 top-full pt-1 font-mono text-[8px] text-slate-300 sm:text-xs">{id}</span>
          </button>
        })}
      </div>
    </div>
    <label className="wave-touch-select hidden">
      <span>Inspect a dimension</span>
      <select value={axis.axis_id} onChange={e=>setFocus(e.target.value)} aria-label="Inspect a dimension">
        {grouped.map(g=><option key={g.axis.axis_id} value={g.axis.axis_id}>{g.axis.name}</option>)}
      </select>
    </label>
    <div aria-live="polite" className="mt-10 flex flex-wrap items-center justify-between gap-3 border-y border-white/15 py-5">
      {session?<Link className="font-semibold text-white hover:underline" href={`/results/${session}/axes/${axis.axis_id}`}><span className="mr-3 font-mono text-sm text-slate-400">{axis.axis_id}</span>{axis.name} ↗</Link>:<strong>{axis.axis_id} · {axis.name}</strong>}
      <div className="flex flex-wrap gap-4 text-sm"><span className="text-cyan-200">{!session&&split?'Principles':label(a)} {format(a)}</span>
        {split && <span className="text-amber-200">{!session?'Applied choices':label(b)} {format(b)}</span>}
        {mode==="split" && a!==undefined && b!==undefined && <span className="text-white">Change {signed((Math.round(b*100)-Math.round(a*100))/100)} pts</span>}
        {person && <span className="text-slate-300">{selected.pairs.length} shared here</span>}
      </div>
    </div>
    {person && <ComparisonDetail key={person.name} name={person.name} sources={person.evidence}
      pairs={grouped.flatMap(g=>g.pairs.map(q=>({...q,user:q.value!,estimate:person.answers[q.id]!})))}/>}
    <p className="mt-4 text-sm leading-6 text-slate-400">Select a column to inspect it. {person?'Only shared answers count here. The two markers show unweighted averages on those items. Blank columns have no overlap.':!session?'Markers average comparable answers in each dimension. '+(split?'Longer lines show larger gaps between principles and choices.':'Each bar represents one answer.'):split?'The longer the line between markers, the more your choices differ from your ideals.': 'Each thin bar is one answer, oriented toward its pole. Dots show weighted scores. Gaps are unanswered or unsure.'} Above zero leans toward {axis.pole_positive}, below toward {axis.pole_negative} on {axis.axis_id}.</p>
  </div>
}
