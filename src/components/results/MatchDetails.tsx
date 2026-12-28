'use client'
import {useState} from 'react'
import type {WaveLeader} from './MatchWave'
import {fitGroups} from '@/lib/results/fit-groups'
import {AXES} from '@/lib/instrument'
import {signed} from '@/lib/results/wave'

const labels={agree:'Where you agree',oppose:'Where you disagree',middle:'Where you land in the middle',outside:'What this type leaves out',missing:'Too few answers'}
const colors={agree:'#087a70',oppose:'#ad402c',middle:'#7351ae',outside:'#596275',missing:'#837c8e'}

export default function MatchDetails({leaders,who}:{leaders:WaveLeader[];who:string}){
  const [index,select]=useState(0)
  const top=leaders.slice(0,3)
  const leader=top[index]??top[0]
  if(!leader)return null
  const groups=fitGroups(leader.traits)
  const keys=Object.keys(groups) as (keyof typeof groups)[]
  const omitted=leader.traits.filter(t=>t.value!==null&&top.every(m=>m.traits.some(x=>x.axis===t.axis&&!x.weight)))
  return <section id="match-details" className="scroll-mt-24 space-y-4">
    <h2 className="text-2xl font-semibold tracking-tight">What each match explains</h2>
    <div className="grid gap-2 sm:grid-cols-3">
      {top.map((m,i)=><button key={m.name} type="button" onClick={()=>select(i)} aria-pressed={leader===m}
        className={'rounded-2xl border p-4 text-left '+(leader===m?'border-violet-600 bg-violet-50 text-violet-900':'bg-white')}>
        <span className="flex justify-between text-sm tabular-nums"><span>#{i+1}</span><b>{m.score}/100</b></span>
        <strong className="mt-1 block">{m.name}</strong>
      </button>)}
    </div>
    <div className="rounded-2xl border bg-white p-4 sm:p-6" aria-live="polite">
      <div className="flex h-2 overflow-hidden rounded-full" aria-hidden="true">{keys.map(k=>
        <i key={k} style={{background:colors[k],flex:groups[k].length}}/>)}</div>
      <p className="mt-3 mb-4 text-sm text-slate-600">Each segment counts dimensions equally. The fit score gives defining traits more weight. Agreement can vary in strength.</p>
      {keys.map(k=>{
        const rows=groups[k]
        if(!rows.length)return k==='oppose'||k==='outside'?<p key={k} className="py-3 border-t text-sm">{k==='oppose'?'No opposing positions on the dimensions compared.':'This type covers all 18 dimensions.'}</p>:null
        const render=(t:typeof rows[number])=>{
          const a=AXES[t.axis]
          const position=(n:number)=>Math.round(Math.abs(n)*100)===0?'Middle':n>0?a.pole_positive:a.pole_negative
          return <div key={t.axis} className="grid gap-1 sm:grid-cols-3 py-2 text-sm">
            <b>{a.name}</b>
            <span className="text-violet-800">{who} &middot; {t.value===null?'Insufficient answers':position(t.value)+' ('+signed(t.value)+')'}</span>
            {t.weight>0&&t.target!==null&&<span className="text-teal-800">Type &middot; {t.target===0?'Within 25 of center':position(t.target)+' ('+signed(t.target)+')'}</span>}
          </div>
        }
        return <div key={leader.name+k} className="border-t py-3">
          <h3 className="font-semibold" style={{color:colors[k]}}>{labels[k]} &middot; {rows.length}</h3>
          {k==='outside'&&<p className="text-sm text-slate-600">This type takes no position here. These views earn no credit or penalty in its fit score.</p>}
          {rows.slice(0,3).map(render)}
          {rows.length>3&&<details><summary className="text-sm cursor-pointer underline">Show {rows.length-3} more</summary>{rows.slice(3).map(render)}</details>}
        </div>
      })}
    </div>
    {top.length>1&&<p className="text-sm text-slate-700">{omitted.length?'Outside all '+top.length+' matches: '+omitted.map(t=>AXES[t.axis].name).join(', ')+'.':'Together, these types cover every measured dimension.'}</p>}
  </section>
}
