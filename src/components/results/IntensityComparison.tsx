'use client'

import type {AuditData} from '@/lib/results/profile-audit'
import MatchWave,{type WaveLeader} from './MatchWave'
import {useState} from 'react'
type Leader={name:string;score:number;close:boolean}
type Row={percent:number;baseline:Leader[];hybrid:WaveLeader[];trials:number;retained:number;rivals:[string,number][];step:number}
type Trial={ranked:number;retained:number;strong:number;close:number}

export default function IntensityComparison({who,rows,trials,audit}:{audit:AuditData;who:string;rows:Row[];trials?:{baseline:Trial;hybrid:Trial}[]}){
  const [index,select]=useState(0)
  const row=rows[index]
  return <section className="intensity-test bg-white border rounded-2xl p-4 sm:p-6">
    <h2 className="text-xl font-semibold">Waveform comparison</h2>
    <MatchWave audit={audit} percent={row.percent} leaders={row.hybrid} who={who}/>
    <details className="mt-4"><summary className="cursor-pointer font-semibold">How stable is this match?</summary>
    {row.trials>0&&<section className="bg-slate-50 p-3 rounded-xl text-sm mt-3">
      <b>{row.hybrid[0]?.close?'Close call':row.retained===row.trials?'Stable lead':'Lead changes in some checks'}</b>
      <p>{row.hybrid[0].name} stayed first in {row.retained} of {row.trials} checks. Each check moved one dimension by {Number((row.step*100).toFixed(1))} points in one direction.</p>
      {row.rivals.length>0&&<p className="mt-1">Other outcomes &middot; {row.rivals.map(([name,count])=>name+' ('+count+')').join(', ')}</p>}
    </section>}
    <p className="text-sm mt-4">Move the slider to scale all scores together. The evidence stays fixed.</p>
    <div className="flex justify-between items-center gap-2 mt-5">
      <label htmlFor="intensity" className="text-sm font-semibold">Original intensity retained</label>
      <strong className="text-2xl tabular-nums text-violet-700">{row.percent}%</strong>
    </div>
    <input className="w-full h-7 accent-violet-700 cursor-pointer" type="range" id="intensity" min={10} max={100} step={10}
      value={row.percent} onChange={e=>select(10-Number(e.target.value)/10)} aria-valuetext={row.percent+' percent'}/>
    <div className="flex justify-between text-xs text-slate-600"><span>10% &middot; Subtle</span><span>100% &middot; Original</span></div>
    <div className="grid gap-3 sm:grid-cols-2 mt-4" aria-live="polite">
      {(['baseline','hybrid'] as const).map(key=><div key={key} className={'rounded-xl p-4 '+(key==='hybrid'?'bg-teal-50':'bg-violet-50')}>
        <h3 className="font-semibold mb-3">{key==='baseline'?'Raw fit':'Adjusted fit'}</h3>
        {row[key].length===0&&<p className="text-sm">No qualifying match</p>}
        {row[key].slice(0,3).map((m,i)=><div key={m.name} className="mb-3 text-sm">
          <div className="flex justify-between gap-2"><span className={i?'':'font-semibold'}>{m.name}</span><b>{m.score}</b></div>
          <div className="rank-scale"><i style={{width:m.score+'%',background:key==='hybrid'?'#00776f':'#7051cb'}}/></div>
        </div>)}
        {row[key][0]?.close&&<p className="text-xs">Another profile is within five points.</p>}
      </div>)}
    </div>
    <p className="text-xs text-slate-600 mt-3">The adjusted scale accounts for the best matches that random profiles can find among 120 types. It preserves rank order. A close call means a gap of five points or less.</p>
    <details className="mt-4">
      <summary className="cursor-pointer font-semibold">Compare all ten levels</summary>
      <table className="mt-3 w-full table-fixed text-left text-xs sm:text-sm">
        <thead><tr><th className="w-14">Level</th><th>Raw</th><th>Adjusted</th></tr></thead>
        <tbody>{rows.map((r,i)=><tr key={r.percent} className={'border-t '+(index===i?'bg-teal-50':'')}>
          <td><button className="underline py-3" onClick={()=>select(i)}>{r.percent}%</button></td>
          {[r.baseline[0],r.hybrid[0]].map((m,k)=><td className="pr-2 py-2" key={k}>{m?<><b>{m.score}</b> {m.name}</>:'No match'}</td>)}
        </tr>)}</tbody>
      </table>
    </details>
    {trials&&<div className="mt-5 pt-4 border-t">
      <h3 className="font-semibold">What if the answers change?</h3>
      <p className="text-sm mt-1">100 simulated questionnaires at {row.percent}% intensity, with rounding, variation and skipped items. Each run uses the same noise at every level.</p>
      <table className="w-full text-left text-sm mt-3 tabular-nums">
        <thead><tr><th>Out of 100</th><th>Previous</th><th>Adjusted</th></tr></thead>
        <tbody>{(['strong','close','ranked','retained'] as const).map(field=><tr key={field} className="border-t">
          <td className="py-2">{field==='strong'?'Scored 75 or higher':field==='close'?'Close calls':field==='ranked'?'Returned a match':'Kept the same leader'}</td>
          <td>{trials[index].baseline[field]}</td><td>{trials[index].hybrid[field]}</td>
        </tr>)}</tbody>
      </table>
      <p className="text-xs text-slate-600 mt-2">Retention compares each method with its own full-intensity result for that run. A missing match never counts as retained. These are simulations, not real respondents.</p>
    </div>}
    <p className="text-xs mt-4">The profile outside this comparison stays at 100%.</p>
    </details>
  </section>
}
