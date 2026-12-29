'use client'

import {useEffect,useRef,useState} from 'react'
import type {HomeProfiles} from '@/lib/v3/home-profiles'
import {signal} from './Artwork'

type Values=HomeProfiles['examples'][number]['values']
const rounded=(n:number)=>Math.sign(n)*Math.round(Math.abs(n))
const signed=(n:number|null)=>n===null?'No data':(rounded(n)>0?'+':'')+rounded(n)
const clamp=(n:number)=>Math.min(100,Math.max(-100,Math.round(n)))

export default function LiveProfile({axes,examples}:HomeProfiles){
  const [index,setIndex]=useState(0)
  const example=examples[index]
  const [edit,setEdit]=useState<{values:Values;recent:number[]}|null>(null)
  const [frameValues,setFrameValues]=useState<Values|null>(null)
  const [playing,setPlaying]=useState(true)
  const settled=edit?.values??example.values
  const values=playing&&frameValues?frameValues:settled
  const pause=()=>{setPlaying(false);setFrameValues(null)}
  const [active,select]=useState(examples[0].top[0]??0)
  const canvas=useRef<HTMLCanvasElement>(null)
  const drag=useRef<{id:number,index:number,offset:number}|null>(null)
  const paint=useRef(()=>{})
  const data=useRef({values,active})
  useEffect(()=>{
    data.current={values,active}
    paint.current()
  },[values,active])
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')
    if(!ctx)return
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0,last=-100,visible=false
    const draw=(now:number)=>{
      const {values,active}=data.current
      ctx.clearRect(0,0,el.clientWidth,el.clientHeight)
      signal(ctx,el.clientWidth,el.clientHeight,motion.matches?0:now/1000,(active+.5)/values.length,values.map(n=>n===null?null:n/100))
    }
    const tick=(now:number)=>{
      if(now-last>30){draw(now);last=now}
      frame=requestAnimationFrame(tick)
    }
    function refresh(){
      cancelAnimationFrame(frame)
      if(!visible)return
      const scale=Math.min(devicePixelRatio,2)
      el.width=el.clientWidth*scale
      el.height=el.clientHeight*scale
      ctx?.setTransform(scale,0,0,scale,0,0)
      draw(performance.now())
      if(!motion.matches)frame=requestAnimationFrame(tick)
    }
    paint.current=()=>{if(motion.matches&&visible)draw(0)}
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()})
    const resize=new ResizeObserver(refresh)
    observer.observe(el);resize.observe(el)
    motion.addEventListener('change',refresh)
    return ()=>{observer.disconnect();resize.disconnect();cancelAnimationFrame(frame);motion.removeEventListener('change',refresh)}
  },[])
  useEffect(()=>{
    if(!playing)return
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0,start=0,last=-100
    const next=(index+1)%examples.length
    const step=(now:number)=>{
      if(!start)start=now
      const elapsed=now-start
      if(elapsed>=5450){
        setFrameValues(null)
        setIndex(next)
        select(examples[next].top[0]??0)
        return
      }
      if(elapsed>4800&&!motion.matches&&now-last>=30){
        last=now
        const t=(elapsed-4800)/650
        setFrameValues(example.values.map((v,k)=>{
          const target=examples[next].values[k]
          return v===null||target===null?v:v+(target-v)*t*t*(3-2*t)
        }))
      }
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[playing,examples,example,index])
  const change=(i:number,n:number)=>{
    pause()
    select(i)
    setEdit(prev=>{
      const base=prev?.values??example.values
      const value=clamp(n)
      if(base[i]===value)return prev
      return {
        values:base.map((v,k)=>i===k?value:v),
        recent:[i,...(prev?.recent??[]).filter(k=>k!==i)],
      }
    })
  }
  const axis=axes[active]
  const strength=(i:number)=>Math.abs(settled[i]??0)
  const top=edit?[...new Set([...edit.recent,...example.top,...axes.map((_,i)=>i).filter(i=>example.backed[i])])]
    .filter(i=>strength(i)>0).sort((a,b)=>strength(b)-strength(a)).slice(0,3):example.top
  const pole=(i:number)=>settled[i]===null?'No data':settled[i]===0?'Neutral':settled[i]!>0?axes[i].pole_positive:axes[i].pole_negative
  const easterEgg=settled.every(v=>v===0)?'Nothing Burger'
    :settled.every(v=>v===100)||settled.every(v=>v===-100)?'Smooth Brain'
    :null
  const position=(y:number)=>{
    const r=canvas.current!.getBoundingClientRect()
    return (0.5-(y-r.top)/r.height)*100/.39
  }
  return <div className="live-profile">
    <div className="live-controls">
      <small>{edit?'Simulated commitments':'Clearest commitments'} · Strength / 100</small>
      <button type="button" onClick={()=>{if(playing)pause();else{setEdit(null);setPlaying(true)}}}>{playing?'Ⅱ  Pause':'Resume'}</button>
    </div>
    <div className="live-ranks" aria-live={playing?'off':'polite'}>
      {easterEgg?<strong className="live-match">{easterEgg}</strong>:top.map((i,rank)=>
        <button type="button" key={axes[i].id} data-commitment={axes[i].id}
          onClick={()=>{pause();select(i)}} aria-label={axes[i].name+', '+pole(i)+', strength '+Math.round(strength(i))+' out of 100'}>
          <span>0{rank+1}</span><strong>{pole(i)}</strong><b>{Math.round(strength(i))}</b>
        </button>)}
      {!easterEgg&&!top.length&&<span>No clear positions</span>}
    </div>
    <div className="live-field" onPointerDown={pause}>
      <canvas ref={canvas} aria-hidden="true"/>
      {axes.map((a,i)=><button key={a.id} data-id={a.id} type="button" role="slider" aria-orientation="vertical"
        aria-label={a.name} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={rounded(values[i]??0)}
        aria-valuetext={signed(values[i])+' '+pole(i)} data-missing={values[i]===null}
        data-active={active===i}
        style={{width:100/axes.length+'%',left:(i+.5)*100/axes.length+'%',top:(50-(values[i]??0)*.39)+'%'}}
        onFocus={()=>{pause();select(i)}} onPointerEnter={()=>{if(!drag.current)select(i)}}
        onPointerDown={e=>{
          if(drag.current||e.button!==0)return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,index:i,offset:(settled[i]??0)-position(e.clientY)}
          pause();select(i)
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(d&&d.id===e.pointerId){
            const next=position(e.clientY)+d.offset
            change(d.index,Math.abs(next)<=6?0:next)
          }
        }}
        onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}
        onKeyDown={e=>{
          const n=rounded(settled[i]??0),delta=e.shiftKey?10:1
          const keys:Record<string,number>={"0":0,ArrowUp:n+delta,ArrowRight:n+delta,ArrowDown:n-delta,ArrowLeft:n-delta,Home:-100,End:100,PageUp:n+10,PageDown:n-10}
          if(Object.hasOwn(keys,e.key)){e.preventDefault();change(i,keys[e.key])}
        }}/>)}
    </div>
    <div className="live-caption">
      <span>↕ Drag a point · 37 commitments</span>
      <strong>{axis.name} <b>{signed(settled[active])}</b></strong>
      <span>↓ {axis.pole_negative} &nbsp; ↑ {axis.pole_positive}</span>
    </div>
    <div className="live-touch-controls">
      <label htmlFor="live-dimension">Adjust a commitment</label>
      <select id="live-dimension" value={active} onChange={e=>{pause();select(Number(e.target.value))}}>
        {axes.map((a,i)=><option key={a.id} value={i}>{a.name} · {a.family}</option>)}
      </select>
      <input type="range" min={-100} max={100} value={rounded(settled[active]??0)}
        aria-label={axis.name+' score'} aria-valuetext={signed(settled[active])}
        onChange={e=>change(active,Number(e.target.value))}/>
      <div><span>{axis.pole_negative}</span><span>{axis.pole_positive}</span></div>
    </div>
  </div>
}
