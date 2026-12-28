'use client'

import AxisAudit from './AxisAudit'
import type {AuditData} from '@/lib/results/profile-audit'
import {useState} from 'react'
import {AXES,type AxisId} from '@/lib/instrument'
import {signed} from '@/lib/results/wave'

import {waveReading,sharedAndDistinct,type WaveTrait} from '@/lib/results/wave-reading'
export type {WaveTrait} from '@/lib/results/wave-reading'
export type WaveLeader={name:string;score:number;close:boolean;scale:number;traits:WaveTrait[]}

const ink='#5936cb',sea='#00776e'
export default function MatchWave({leaders,who,audit,percent}:{audit:AuditData;percent:number;leaders:WaveLeader[];who:string}){
  const [selection,choose]=useState('')
  const [scoredOnly,filter]=useState(false)
  const [normalize,setNormalize]=useState(false)
  const [axis,inspect]=useState<AxisId>()
  const leader=leaders.find(m=>m.name===selection)??leaders[0]
  if(!leader)return null
  const reading=waveReading(leader.traits,leader.scale,who)
  const close=leaders.filter(m=>m.close)
  const {shared,highlights}=sharedAndDistinct(close)
  const pole=(t:WaveTrait)=>t.value!>0?AXES[t.axis].pole_positive:AXES[t.axis].pole_negative
  const all=leader.traits.map(c=>({...c,user:c.value===null?null:c.value*(normalize&&c.target?leader.scale:1)}))
  const scored=all.filter(c=>c.target!==null)
  const data=scoredOnly?scored:all
  const distance=(c:typeof data[number])=>Math.abs((c.user??0)-(c.target??0))
  const active=data.find(c=>c.axis===axis)??scored.reduce((a,b)=>distance(b)>distance(a)?b:a)
  const meta=AXES[active.axis]
  const bound=Math.max(1,...data.map(c=>Math.abs(c.user??0)))
  const role=(c:typeof active)=>!c.weight?'Outside this profile':c.target===null?'Insufficient answers':c.weight===1?'Defining (1x)':c.weight===.5?'Supporting (0.5x)':'Context (0.25x)'
  const px=(i:number)=>100*(i+.5)/data.length
  const py=(n:number)=>50-44*n/bound
  const line=(key:'user'|'target')=>data.map((c,i)=>{
    const value=c[key],previous=data[i-1]?.[key]
    if(value===null)return ''
    const x=px(i),y=py(value)
    if(previous==null)return 'M'+x+' '+y
    const mid=(x+px(i-1))/2
    return ['C',mid,py(previous),mid,y,x,y].join(' ')
  }).join(' ')
  const description=(n:number)=>n===0?'Middle':n>0?meta.pole_positive:meta.pole_negative
  return <section className="mt-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="text-sm font-semibold" htmlFor="wave-match">Compare with</label>
      <select id="wave-match" className="max-w-full rounded-lg border p-2 text-sm bg-white" value={leader.name}
        onChange={e=>{choose(e.target.value);inspect(undefined)}}>
        {leaders.map(m=><option value={m.name} key={m.name}>{m.name} ({m.score})</option>)}
      </select>
    </div>
    <div className="flex flex-wrap justify-between gap-2 my-3 text-sm">
      <span style={{color:ink}}><b>&#9679; {who}</b></span>
      <span style={{color:sea}}><b>&#9670; {leader.name}</b></span>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs mb-3 items-center">
      <b>{scored.length} of 18 scored</b>
      {[[1,'Defining'],[.5,'Supporting'],[.25,'Context']].map(([w,label])=>
        <span key={w}><span style={{color:sea,fontSize:9+Number(w)*7}}>&#9670;</span> {label} {w}x</span>)}
    </div>
    <div className="grid sm:grid-cols-2 gap-3 my-4 text-sm">
      <label className="cursor-pointer rounded-xl border p-3">
        <input type="checkbox" className="accent-violet-700 mr-2" checked={scoredOnly} onChange={e=>filter(e.target.checked)}/>
        <b>Hide unscored axes</b>
        <span className="block mt-1 text-xs text-slate-600">Show only the {scored.length} dimensions used for this match.</span>
      </label>
      <label className="cursor-pointer rounded-xl border p-3">
        <input type="checkbox" className="accent-violet-700 mr-2" checked={normalize} onChange={e=>setNormalize(e.target.checked)}/>
        <b>Ignore differences in strength</b>
        <span className="block mt-1 text-xs text-slate-600">Resize the purple line to see where both profiles lean the same way. Your match score stays the same.</span>
      </label>
    </div>
    <div className="overflow-x-auto"><div className="relative rounded-xl border bg-slate-50"  style={{minWidth:data.length*30+44,height:'clamp(210px,30vw,310px)',padding:'8px 6px 27px 32px'}}>
      <div className="relative h-full">
        {[bound,0,-bound].map(v=><span key={v} className="absolute text-slate-500 font-mono" style={{fontSize:10,right:'100%',marginRight:3,top:py(v)+'%',transform:'translateY(-50%)'}}>{signed(v)}</span>)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
          {[bound,bound/2,0,-bound/2,-bound].map(n=><path key={n} d={'M0 '+py(n)+' H100'} stroke={n?'#e5e1ef':'#aaa4bf'} vectorEffect="non-scaling-stroke"/>)}
          {data.map((c,i)=><g key={c.axis}>
            {c.target!==null&&<rect x={px(i)-46/data.length} width={92/data.length} height="100" fill={sea} opacity={.025+c.weight*.10}/>}
            {c.axis===active.axis&&<rect x={px(i)-50/data.length} width={100/data.length} height="100" fill="#6546dc" opacity=".07"/>}
            {c.target===0&&<rect x={px(i)-30/data.length} y={py(.25)} height={py(-.25)-py(.25)} width={60/data.length} fill={sea} opacity=".15"/>}
            {c.user!==null&&c.target!==null&&<path d={'M'+px(i)+' '+py(c.user)+' V'+py(c.target)} stroke="#bcb3d2" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>}
          </g>)}
          <path d={line('target')} stroke={sea} strokeDasharray="7 4" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
          <path d={line('user')} stroke={ink} strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke"/>
        </svg>
        {data.map((c,i)=><button type="button" key={c.axis} aria-pressed={active.axis===c.axis}
          aria-label={AXES[c.axis].name+', '+who+' '+(c.user===null?'insufficient':signed(c.user))+', '+role(c)+(c.target===null?'':', target '+signed(c.target))}
          onClick={()=>inspect(c.axis)} onFocus={()=>inspect(c.axis)}
          style={{position:'absolute',left:i*100/data.length+'%',width:100/data.length+'%',height:'100%',top:0,padding:0,background:'transparent',border:0}}>
          {c.target!==null&&<span style={{position:'absolute',left:'50%',top:py(c.target)+'%',width:7+7*c.weight,height:7+7*c.weight,background:sea,transform:'translate(-50%,-50%) rotate(45deg)'}}/>}
          {c.user!==null&&<span style={{position:'absolute',left:'50%',top:py(c.user)+'%',width:10,height:10,background:c.target===null?'#858094':ink,borderRadius:10,border:'2px solid white',transform:'translate(-50%,-50%)'}}/>}
          <span className="absolute inset-x-0 top-full text-xs font-mono" style={{color:c.axis===active.axis?ink:c.target===null?'#716d7c':sea,fontWeight:c.target===null?400:700}}>{c.axis}</span>
        </button>)}
      </div>
    </div>
    </div>
    <div className="mt-3 rounded-xl bg-violet-50 p-4 text-sm leading-relaxed text-slate-800" aria-live="polite">
      <b>{normalize?'Before resizing':'How the profiles compare'}</b>
      <p>{reading.text}</p>
      {reading.axis&&<button type="button" className="underline text-violet-800 mt-1" onClick={()=>inspect(reading.axis)}>Explore that difference</button>}
    </div>
    {close.length>1&&<section className="my-3 text-sm rounded-xl border p-4">
      <b>Why {close.length} profiles are within five points</b>
      {shared&&<p className="mt-1">{close.length===2?'Both profiles':'All '+close.length+' profiles'} lean the same way as {who==='You'?'you':who} on {AXES[shared.axis].name} ({pole(shared)}).</p>}
      <p className="my-2 text-xs text-slate-600">Select a profile to see the highlighted issue on the chart.</p>
      {close.slice(0,3).map((m,i)=>{
        const {trait,distinct}=highlights[i]
        return <button key={m.name} type="button" aria-pressed={leader===m}
          onClick={()=>{choose(m.name);inspect(trait?.axis)}}
          className={'block text-left w-full p-2 rounded-lg '+(leader===m?'bg-teal-50 text-teal-900':'hover:bg-slate-50')}>
          <b>{m.name} · {m.score}</b>
          {trait&&<span className="block text-xs mt-1">{distinct?'This match puts more weight on':'Also agrees on'} {AXES[trait.axis].name} ({pole(trait)}).</span>}
        </button>
      })}
      {close.length>3&&<p className="text-xs">See the remaining profiles in the comparison menu above.</p>}
    </section>}
    <div className="py-3 text-sm" aria-live="polite">
      <b>{meta.name}</b> &middot; {role(active)}
      <div className="grid sm:grid-cols-2 gap-1 mt-1">
        <span style={{color:ink}}>{who} {active.user===null?"Insufficient answers":<>{normalize&&active.target!==null&&active.target!==0&&active.value!==null&&<>{signed(active.value)} &rarr; </>}<b>{signed(active.user)}</b> {description(active.user)}</>}</span>
        <span style={{color:sea}}>{active.target===null?"Excluded from fit":<>Target <b>{active.target===0?'within 25 of zero':signed(active.target)}</b> {description(active.target)}</>}</span>
      </div>
    </div>
    <p className="text-xs text-slate-600">Shaded columns count toward the fit. Darker shading means more weight. Select a point for details. {normalize?'Directional scores are scaled to the target intensity. Middle constraints keep their actual values.':'Gray dots show unscored positions. Gaps in the dashed line mean no comparison.'}</p>
    <AxisAudit key={leader.name+active.axis} audit={audit} axis={active.axis} who={who} profile={leader.name} original={active.value===null?null:active.value*100/percent} percent={percent}/>
  </section>
}
