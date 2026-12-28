'use client'

import Link from 'next/link'
import { useState } from 'react'

const cases = [
  {title:'Privacy', questions:['I would let a stadium store my face scan to skip a long entry line.', 'I would use the faster line if the stadium had to erase my scan immediately after entry.']},
  {title:'Delivery fees', questions:['My city should cap delivery fees even if two of the three delivery apps leave.', 'My city should cap delivery fees if all three apps will keep serving the same neighborhoods.']},
  {title:'Water',questions:['A national law should require public water ownership even if my town votes to keep its private provider.', 'The national law should override the same vote if the provider charges twice the regional average.']}
]
const ratings=['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']
const count=cases.length*2
const fresh=(): (number|null)[]=>Array(count).fill(null)

export default function LandingDemo() {
  const [step,setStep]=useState(0)
  const [answers,setAnswers]=useState(fresh)
  const scene=cases[Math.floor(step/2)]
  const done=step===count
  const filled=answers.filter(a=>a!==null).length
  const changes=cases.filter((_,i)=>answers[i*2]!==answers[i*2+1]).length
  const points=answers.slice(0,filled).map((v,i)=>({x:40+i*80,y:76-v!*30}))
  const curve=points.map(({x,y},i)=>i===0?'M'+x+' '+y:
    'C'+(x-40)+' '+points[i-1].y+' '+(x-40)+' '+y+' '+x+' '+y).join(' ')
  return <div className="trial">
    <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest text-slate-300">
      <span>Your trial waveform</span><span>{filled} / {count}</span>
    </div>
    <svg className="mt-4 w-full" viewBox="0 0 480 152" role="img" aria-label={answers.map((v,i)=>cases[Math.floor(i/2)].title+' '+(v===null?'unanswered':ratings[v+2])).join(', ')}>
      {[16,76,136].map(y=><path key={y} d={`M0 ${y}H480`} stroke={y===76?'#607495':'#324460'} strokeDasharray={y===76?'0':'2 5'}/>)}
      {!done && <rect x={step*80} width="80" height="152" fill="#ffffff0a" rx="8"/>}
      {points.slice(1).map((p,i)=>Array.from({length:19},(_,j)=>{
        const t=(j+1)/20
        const y=points[i].y+(p.y-points[i].y)*t*t*(3-2*t)
        const x=points[i].x+80*(1.5*t-1.5*t*t+t*t*t)
        return <line key={j} x1={x} x2={x} y1="76" y2={y} stroke={y<76?'#73f5ec':'#c699ff'} opacity=".42" strokeWidth="2"/>
      }))}
      <path d={curve} stroke="#a6dafe" strokeWidth="2.6" fill="none"/>
      {answers.map((v,i)=><g key={i} transform={'translate('+(40+80*i)+' 76)'}>
        {v===null?<circle r="5" stroke={i===step?'white':'#64819e'} fill="#0b1531"/>:
          <g key={v} className="trial-pulse" stroke={v>0?'#73f5ec':v<0?'#c699ff':'#cee0ff'}>
            <path d={'M0 0V'+(-30*v)} strokeWidth="2.5"/>
            <circle cy={-30*v} r="5" fill="white" strokeWidth="2"/>
          </g>}
      </g>)}
    </svg>
    <div className="mb-6 grid grid-cols-3 divide-x divide-white/15 text-center text-xs text-slate-300">
      {cases.map(({title},i)=><button key={title} disabled={i*2>filled} className="py-2 hover:text-white disabled:opacity-50" onClick={()=>setStep(i*2)}>{title}</button>)}
    </div>
    <div aria-live="polite">
      {done?<div>
        <h3 className="text-xl font-bold">{changes===0?'You held your position in all three scenarios.':`Your rating shifted in ${changes} of 3 scenarios.`}</h3>
        <div className="my-4 divide-y divide-white/10">{cases.map((c,i)=><button key={c.title} className="block w-full py-3 text-left text-sm" onClick={()=>setStep(i*2)}>
          <span className="block font-medium">{c.title} ↗</span>
          {[0,1].map(j=>{const v=answers[2*i+j]!;return <span key={j} className={v>0?'text-cyan-200':v<0?'text-violet-200':'text-slate-200'}>{j?' → ':''}{ratings[v+2]}</span>})}
        </button>)}</div>
        <p className="text-sm text-slate-400">Each pair shows your first choice and your response when one condition changed. These trial answers stay separate from the evaluation.</p>
      </div>:<>
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-cyan-200">{scene.title} / {step%2?'Changed condition':'First choice'}</p>
        <h3 className="min-h-24 text-xl font-semibold leading-snug sm:text-2xl">{scene.questions[step%2]}</h3>
        <div className="mt-5 grid grid-cols-5 gap-1 sm:gap-2">{ratings.map((answer,i)=>
          <button key={answer} onClick={()=>setAnswers(answers.map((v,j)=>j===step?i-2:v))} aria-pressed={answers[step]===i-2}
            className={'flex min-w-0 flex-col items-center gap-2 rounded-lg border px-0.5 py-3 text-[10px] leading-tight transition hover:bg-white/10 aria-pressed:ring-2 aria-pressed:ring-current sm:text-xs '+(i<2?'border-violet-300/50 text-violet-200 aria-pressed:bg-violet-400/25':i>2?'border-cyan-300/50 text-cyan-200 aria-pressed:bg-cyan-400/20':'border-slate-500 text-slate-200 aria-pressed:bg-slate-500/30')}>
            <span aria-hidden className="font-mono text-base">{i>2?'+':''}{i-2}</span><span>{answer}</span>
          </button>)}</div>
        <p className="mt-4 text-sm text-slate-400">Agreement rises above the line. Disagreement dips below. The farther from center, the stronger your view.</p>
      </>}
    </div>
    <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-sm">
      <button disabled={step===0} className="text-slate-300 disabled:opacity-40" onClick={()=>{if(done){setAnswers(fresh());setStep(0)}else setStep(step-1)}}>{done?'Start over':'← Back'}</button>
      {done?<Link href="/survey" className="font-semibold text-cyan-200">Take the full test →</Link>:<button className="font-semibold text-cyan-200 disabled:opacity-40" disabled={answers[step]===null} onClick={()=>setStep(step+1)}>{step===count-1?'See my waveform':step%2?'Next scenario':'Change the stakes'} →</button>}
    </div>
  </div>
}
