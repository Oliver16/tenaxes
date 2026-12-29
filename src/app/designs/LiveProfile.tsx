'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import type {HomeProfiles} from '@/lib/v3/home-profiles'
import {leanLabels,leanName} from '@/lib/v3/lean-labels'
import {signal} from './Artwork'

type Values=HomeProfiles['examples'][number]['values']
const holdMs=3100,transitionMs=550
const rounded=(n:number)=>Math.sign(n)*Math.round(Math.abs(n))
const signed=(n:number|null)=>n===null?'No data':(rounded(n)>0?'+':'')+rounded(n)
const clamp=(n:number)=>Math.min(100,Math.max(-100,Math.round(n)))

export default function LiveProfile({axes,examples:profiles}:HomeProfiles){
  const examples=useMemo(()=>{
    const name=(p:HomeProfiles['examples'][number])=>{
      if(p.shared.length)return p.shared.slice(0,3).map(m=>m.id).join(',')
      const i=p.top[0]
      return i===undefined?'':leanName(axes[i].id,p.values[i]!)
    }
    // Keep all examples, separating adjacent profiles with the same headline.
    const order=profiles.slice()
    for(let i=1;i<order.length;i++){
      const previous=name(order[i-1])
      if(name(order[i])!==previous)continue
      const next=order.findIndex((p,j)=>j>i&&name(p)!==previous)
      if(next>=0)order.splice(i,0,...order.splice(next,1))
    }
    return order
  },[axes,profiles])
  const [detail,showDetail]=useState('')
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
      signal(ctx,el.clientWidth,el.clientHeight,motion.matches?0:now/1000,(active+.5)/values.length,values.map(n=>(n??0)/100))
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
      if(elapsed>=holdMs+transitionMs){
        setFrameValues(null)
        setIndex(next)
        select(examples[next].top[0]??0)
        return
      }
      if(elapsed>holdMs&&!motion.matches&&now-last>=30){
        last=now
        const t=(elapsed-holdMs)/transitionMs
        setFrameValues(example.values.map((v,k)=>{
          const from=v??0,target=examples[next].values[k]??0
          return from+(target-from)*t*t*(3-2*t)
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
    showDetail('')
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
  const [low,high]=leanLabels[axis.id]
  const strength=(i:number)=>Math.abs(settled[i]??0)
  const top=edit?[...new Set([...edit.recent,...example.top,...axes.map((_,i)=>i).filter(i=>example.backed[i])])]
    .filter(i=>strength(i)>0).sort((a,b)=>strength(b)-strength(a)).slice(0,3):example.top
  const pole=(i:number)=>settled[i]===null?'No data':settled[i]===0?'Neutral':leanLabels[axes[i].id][settled[i]!>0?1:0]
  const easterEgg=settled.every(v=>(v??0)===0)&&settled.some(v=>v===0)?'Nothing Burger'
    :settled.every(v=>v===100)||settled.every(v=>v===-100)?'Smooth Brain'
    :null
  const matches=edit||easterEgg?[]:example.shared.slice(0,3)
  const expanded=matches.find(m=>m.id===detail)
  const leader=top[0]
  const headline=easterEgg??(leader===undefined?'No clear lean':leanName(axes[leader].id,settled[leader]!))
  const position=(y:number)=>{
    const r=canvas.current!.getBoundingClientRect()
    return (0.5-(y-r.top)/r.height)*100/.39
  }
  return <div className="live-profile">
    <div className="live-controls">
      <div>
        <small>{matches.length?'Shared positions':edit?'Simulated lean':'Leading lean'}</small>
        <div className="live-match" aria-live={playing?'off':'polite'}>
          {matches.length?matches.map(m=><button type="button" key={m.id} className="live-type"
            aria-expanded={detail===m.id} aria-controls="hero-definition"
            onClick={()=>{pause();showDetail(detail===m.id?'':m.id)}}>{m.label}</button>)
            :<strong data-commitment={easterEgg?undefined:axes[leader]?.id}>{headline}</strong>}
        </div>
      </div>
      <button type="button" onClick={()=>{if(playing)pause();else{showDetail('');setEdit(null);setPlaying(true)}}}>{playing?'Ⅱ  Pause':'Resume'}</button>
    </div>
    <div id="hero-definition" hidden={!expanded}>{expanded&&<><strong>{expanded.label}</strong> · {expanded.summary}</>}</div>
    <div className="live-field" onPointerDown={pause}>
      <canvas ref={canvas} aria-hidden="true"/>
      {axes.map((a,i)=><button key={a.id} data-id={a.id} type="button" role="slider" aria-orientation="vertical"
        aria-label={a.name} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={rounded(values[i]??0)}
        aria-valuetext={signed(values[i])+' '+pole(i)} data-missing={settled[i]===null}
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
    <div className="live-inspector">
      <div className="live-chosen">
        <label htmlFor="live-dimension">Adjust a point</label>
        <strong>{axis.name}</strong>
        <output htmlFor="live-value">{signed(settled[active])}</output>
      </div>
      <select id="live-dimension" value={active} onChange={e=>{pause();select(Number(e.target.value))}}>
        {axes.map((a,i)=><option key={a.id} value={i}>{a.name} · {a.family}</option>)}
      </select>
      <div className="live-scale">
        <span>−100 · {low}</span>
        <input id="live-value" type="range" min={-100} max={100} value={rounded(settled[active]??0)}
          aria-label={axis.name+' score'} aria-valuetext={signed(settled[active])}
          onChange={e=>change(active,Number(e.target.value))}/>
        <span>{high} · +100</span>
      </div>
    </div>
  </div>
}
