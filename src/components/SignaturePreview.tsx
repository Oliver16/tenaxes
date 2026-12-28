'use client'

import { useState } from 'react'
import Link from 'next/link'
import { signed, type Dimension } from '@/lib/results/wave'

export default function SignaturePreview({axes,session="sample"}:{axes:Dimension[],session?:string}) {
  const [active,setActive]=useState(2)
  const selected=axes[active]?active:0
  const picked=axes[selected]
  if (!picked) return null
  const width=axes.length*36
  const x=(i:number)=>18+i*36
  const y=(i:number)=>150-axes[i].score*142
  const curve=axes.map((_,i)=>i===0 ? 'M18 '+y(i) :
    `C${x(i)-18} ${y(i-1)} ${x(i)-18} ${y(i)} ${x(i)} ${y(i)}`).join(' ')
  return <div className="signature mx-auto w-full min-w-0 max-w-2xl">
    <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest text-slate-400">
      <span className="text-cyan-200">{session==='sample'?'Sample signature':'Your signature'}</span>
      <span>{axes.length} dimensions</span>
    </div>
    <div className="relative my-4">
      <svg viewBox={`0 0 ${width} 300`} className="w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="spectral">
            <stop stopColor="#008481"/><stop offset=".48" stopColor="#4558d9"/><stop offset="1" stopColor="#9432c9"/>
          </linearGradient>
          <pattern id="stems" width="4.5" height="300" patternUnits="userSpaceOnUse">
            <rect width="2.4" height="300" fill="white"/>
          </pattern>
          <mask id="bars"><rect width={width} height="300" fill="url(#stems)"/></mask>
        </defs>
        {[8,79,150,221,292].map(h=><path key={h} d={`M0 ${h}H${width}`} stroke={h===150?'#89839e':'#d3cde4'} strokeDasharray={h===150?'0':'2 6'}/>)}
        <g className="signature-trace">
          <path d={curve+` L${width-18} 150H18Z`} fill="url(#spectral)" mask="url(#bars)" opacity=".78"/>
          <path d={curve} fill="none" stroke="url(#spectral)" strokeWidth="3" style={{filter:'drop-shadow(0 0 6px #937de822)'}}/>
          {axes.map((a,i)=><circle key={a.axis_id} cx={x(i)} cy={y(i)} r="3.6" fill="#372568"/>)}
        </g>
        <g transform={`translate(${x(selected)},0)`}>
          <path d="M0 8V292" stroke="#6245ba" opacity=".55" strokeDasharray="3 4"/>
          <circle cy={y(selected)} r="13" stroke="#4e22ab" fill="#ffffff"/>
          <circle cy={y(selected)} r="6" fill="#4e22ab"/>
        </g>
      </svg>
      <div className="absolute inset-0 flex">
        {axes.map((a,i)=><button key={a.axis_id} aria-label={a.name+' '+signed(a.score)} aria-pressed={i===selected}
          onMouseEnter={()=>setActive(i)} onFocus={()=>setActive(i)} onClick={()=>setActive(i)}
          className="min-w-0 flex-1 rounded-sm aria-pressed:bg-cyan-100/5 focus-visible:outline-violet-600"/>)}
      </div>
    </div>
    <div className="flex items-center justify-between gap-3">
      <Link href={`/results/${session}/axes/${picked.axis_id}`} className="text-lg font-semibold hover:underline sm:text-xl">
        <span className="mr-2 font-mono text-sm text-slate-400">{picked.axis_id}</span>{picked.name} ↗
      </Link>
      <strong className="font-mono text-2xl text-cyan-200">{signed(picked.score)}</strong>
    </div>
    <div className="relative my-4 h-1 rounded-full bg-gradient-to-r from-violet-400 via-slate-600 to-cyan-300">
      <span style={{left:50+50*picked.score+'%'}} className="absolute -top-1 h-3 w-3 -translate-x-1/2 rounded-full bg-violet-900 motion-safe:transition-all"/>
    </div>
    <div className="flex justify-between gap-4 text-sm text-slate-300"><span>{picked.pole_negative}</span><span className="text-right">{picked.pole_positive}</span></div>
    <p className="mt-5 text-center text-xs text-slate-400">Select a point to explore its score.</p>
  </div>
}
