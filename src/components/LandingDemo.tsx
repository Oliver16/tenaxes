'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { cases, trialScores } from '@/lib/results/trial'
import { signed } from '@/lib/results/wave'

const ratings=['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']
const count=cases.length*2
const fresh=(): (number|null)[]=>Array(count).fill(null)

export default function LandingDemo() {
  const [step,setStep]=useState(0)
  const [answers,setAnswers]=useState(fresh)
  const chart=useRef<SVGSVGElement>(null)
  const [chartWidth,setChartWidth]=useState(526)
  useEffect(()=>{
    const el=chart.current
    if(!el)return
    const observer=new ResizeObserver(([entry])=>{
      setChartWidth(Math.max(220,Math.min(526,Math.round(entry.contentRect.width))))
    })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  const plotWidth=chartWidth-46
  const x=(n:number)=>n*plotWidth/480
  const scene=cases[Math.floor(step/2)]
  const done=step===count
  const filled=answers.filter(a=>a!==null).length
  const changes=cases.filter((_,i)=>answers[i*2]!==answers[i*2+1]).length
  const scores=trialScores(answers)
  const y=(v:number)=>88-v*72
  const curve=scores.map((score,i)=>{
    if(score===null) return ''
    const center=x(80+160*i)
    const previous=scores[i-1]
    return previous==null?'M'+center+' '+y(score):'C'+(center-x(80))+' '+y(previous)+' '+(center-x(80))+' '+y(score)+' '+center+' '+y(score)
  }).join(' ')
  return <div className="trial">
    <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest text-slate-300">
      <span>Your trial waveform</span><span>{filled} / {count}</span>
    </div>
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
      <span><span className="mr-1 text-violet-300">▥</span> Individual ratings</span>
      <span><span className="mr-1 text-cyan-200">━●━</span> Average per topic</span>
    </div>
    <svg ref={chart} className="mt-2 w-full" viewBox={`-46 0 ${chartWidth} 176`} role="img" aria-label={cases.map((c,i)=>c.title+' '+answers.slice(i*2,i*2+2).map(v=>v===null?'unanswered':ratings[v+2]).join(', ')+', average '+(scores[i]===null?'pending':signed(scores[i]!))).join('. ')}>
      {[-1,-.5,0,.5,1].map(v=><g key={v}>
        <text x="-7" y={y(v)+5} textAnchor="end" fill="#514d62" fontSize="14" fontFamily="monospace">{signed(v)}</text>
        <path d={'M0 '+y(v)+'H'+plotWidth} stroke={v===0?'#888397':'#c7c2d8'} strokeDasharray={v===0?'0':'2 5'}/>
      </g>)}
      {[160,320].map(n=><path key={n} d={'M'+x(n)+' 4V172'} stroke="#dcd9e5"/>)}
      {!done && <rect x={x(step*80)} y="4" width={x(80)} height="168" fill="#613fea0d" rx="8"/>}
      {answers.map((v,i)=><g key={i} transform={'translate('+x(40+80*i)+' 88)'}>
        {v===null?<circle r="5" stroke={i===step?'#5939df':'#9690ac'} fill="#ffffff"/>:
          <g key={v} className="trial-pulse" fill={v>0?'#149b94':v<0?'#7959e6':'#5c5973'}>
            <rect x="-9" width="18" rx="2" y={v===0?-7:Math.min(0,-36*v)} height={Math.max(14,Math.abs(v)*36)} opacity=".8"/>
          </g>}
      </g>)}
      <path d={curve} stroke="#008279" strokeWidth="2" opacity=".65" fill="none"/>
      {scores.map((v,i)=>v===null?null:<g key={i} transform={'translate('+x(80+160*i)+' '+y(v)+')'}>
        <path d={`M-${x(65)} 0H${x(65)}`} stroke="#fff" strokeWidth="7"/>
        <path d={`M-${x(65)} 0H${x(65)}`} stroke="#007e79" strokeWidth="3" strokeDasharray={answers[2*i+1]===null?'6 4':undefined}/>
        <circle r="6" fill="#fff" stroke="#00645e" strokeWidth="2"/>
      </g>)}
    </svg>
    <div style={{marginLeft:46/chartWidth*100+'%'}} className="mb-5 grid grid-cols-3 divide-x divide-white/15 text-center text-xs text-slate-300">
      {cases.map(({title,axis},i)=><button key={title} disabled={i*2>filled} className="py-1 hover:text-white disabled:opacity-50" onClick={()=>setStep(i*2)}>
        {title}<span className="mt-1 block font-mono text-cyan-200">{axis} {scores[i]===null?'—':signed(scores[i]!)}</span>
      </button>)}
    </div>
    <div aria-live="polite">
      {done?<div>
        <h3 className="text-xl font-bold">{changes===0?'You held your position in all three scenarios.':`Your rating shifted in ${changes} of 3 scenarios.`}</h3>
        <div className="my-4 divide-y divide-white/10">{cases.map((c,i)=><button key={c.title} className="block w-full py-3 text-left text-sm" onClick={()=>setStep(i*2)}>
          <span className="block font-medium">{c.title} ↗</span>
          {[0,1].map(j=>{const v=answers[2*i+j]!;return <span key={j} className={v>0?'text-cyan-200':v<0?'text-violet-200':'text-slate-200'}>{j?' → ':''}{ratings[v+2]}</span>})}
        </button>)}</div>
        <p className="text-sm text-slate-400">Each dot averages two equally weighted ratings. Opposite ratings can balance at zero. The full test uses more questions and weights for each dimension.</p>
      </div>:<>
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-cyan-200">{scene.title} / {step%2?'Changed condition':'First choice'}</p>
        <h3 className="min-h-24 text-xl font-semibold leading-snug sm:text-2xl">{scene.questions[step%2]}</h3>
        <div className="mt-5 grid grid-cols-5 gap-1 sm:gap-2">{ratings.map((answer,i)=>
          <button key={answer} onClick={()=>setAnswers(answers.map((v,j)=>j===step?i-2:v))} aria-pressed={answers[step]===i-2}
            className={'flex min-w-0 flex-col items-center gap-2 rounded-lg border px-0.5 py-3 text-[10px] leading-tight transition hover:bg-white/10 aria-pressed:ring-2 aria-pressed:ring-current sm:text-xs '+(i<2?'border-violet-300/50 text-violet-200 aria-pressed:bg-violet-400/25':i>2?'border-cyan-300/50 text-cyan-200 aria-pressed:bg-cyan-400/20':'border-slate-500 text-slate-200 aria-pressed:bg-slate-500/30')}>
            <span aria-hidden className="font-mono text-base">{i>2?'+':''}{i-2}</span><span>{answer}</span>
          </button>)}</div>
        <p className="mt-4 text-sm text-slate-400">Positive scores lean toward {scene.pole.toLowerCase()}. A dashed line shows one rating. Your second rating completes the average.</p>
      </>}
    </div>
    <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-sm">
      <button disabled={step===0} className="text-slate-300 disabled:opacity-40" onClick={()=>{if(done){setAnswers(fresh());setStep(0)}else setStep(step-1)}}>{done?'Start over':'← Back'}</button>
      {done?<Link href="/survey" className="font-semibold text-cyan-200">Take the full test →</Link>:<button className="font-semibold text-cyan-200 disabled:opacity-40" disabled={answers[step]===null} onClick={()=>setStep(step+1)}>{step===count-1?'See my waveform':step%2?'Next scenario':'Change the stakes'} →</button>}
    </div>
  </div>
}
