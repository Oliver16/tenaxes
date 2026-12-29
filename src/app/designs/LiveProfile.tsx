'use client'

import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import type {HomeProfiles} from '@/lib/v3/home-profiles'
import {leanLabels,leanName} from '@/lib/v3/lean-labels'
import {amplitude,createSignal} from './Artwork'

type Values=HomeProfiles['examples'][number]['values']
const holdMs=2800,transitionMs=850
const rounded=(n:number)=>Math.sign(n)*Math.round(Math.abs(n))
const signed=(n:number|null)=>n===null?'No data':(rounded(n)>0?'+':'')+rounded(n)
const clamp=(n:number)=>Math.min(100,Math.max(-100,Math.round(n)))

const glyphs='ABCDEFGHJKLMNPQRSTUVXYZ0123456789'
const Decode=memo(function Decode({text,tick,slot,total}:{text:string;tick:number;slot:number;total:number}){
  if(!tick)return <>{text}</>
  const t=tick/20
  return <span className="live-decode" aria-hidden="true">{Array.from(text,(ch,i)=>{
    if(ch===' ')return ' '
    const x=(slot+(i+.5)/text.length)/total
    const locked=t<.25?x>t*4:x<=(t-.25)/.75
    if(locked)return <span key={i}>{ch}</span>
    const pool=/[ilIjtfr]/.test(ch)?'|:!·':glyphs
    const glyph=pool[(17*i+tick*13+slot*7)%pool.length]
    return <span key={i} className="live-code" data-glyph={ch===ch.toLowerCase()?glyph.toLowerCase():glyph}>{ch}</span>
  })}</span>
})

export default function LiveProfile({axes,examples}:HomeProfiles){
  const [detail,showDetail]=useState('')
  const [index,setIndex]=useState(0)
  const example=examples[index]
  const [edit,setEdit]=useState<{values:Values;recent:number[]}|null>(null)
  const [progress,setProgress]=useState(0)
  const elapsed=useRef(0)
  const [resumeFrom,setResumeFrom]=useState<Values|null>(null)
  const next=examples[(index+1)%examples.length]
  const [playing,setPlaying]=useState(true)
  const settled=edit?.values??example.values
  const blend=progress*progress*(3-2*progress)
  const moving=progress>0
  const values=moving?(resumeFrom??settled).map((v,k)=>{
    const start=v??0
    return start+((next.values[k]??0)-start)*blend
  }):resumeFrom??settled
  const pause=()=>setPlaying(false)
  const resume=()=>{
    showDetail('')
    if(edit){
      setResumeFrom(values)
      setEdit(null)
      elapsed.current=holdMs
      setProgress(0)
    }
    setPlaying(true)
  }
  const [active,select]=useState(examples[0].top[0]??0)
  const canvas=useRef<HTMLCanvasElement>(null)
  const drag=useRef<{id:number,index:number,offset:number}|null>(null)
  const paint=useRef(()=>{})
  const sweep=moving&&playing?Math.max(0,(progress-.25)/.75):null
  const data=useRef({values,active,moving,playing,sweep})
  useLayoutEffect(()=>{
    data.current={values,active,moving,playing,sweep}
    paint.current()
  },[values,active,moving,playing,sweep])
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')
    if(!ctx)return
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0,last=-100,visible=false
    let signal:ReturnType<typeof createSignal>
    const draw=(now:number)=>{
      const {values,active}=data.current
      signal(motion.matches?0:now/1000,(active+.5)/values.length,values.map(n=>(n??0)/100),data.current.sweep)
    }
    const tick=(now:number)=>{
      if(data.current.playing&&!data.current.moving&&now-last>30){draw(now);last=now}
      frame=requestAnimationFrame(tick)
    }
    function refresh(){
      cancelAnimationFrame(frame)
      if(!visible)return
      const scale=Math.min(devicePixelRatio,2)
      const w=el.clientWidth,h=el.clientHeight
      el.width=w*scale
      el.height=h*scale
      ctx?.setTransform(scale,0,0,scale,0,0)
      signal=createSignal(ctx!,w,h)
      draw(performance.now())
      if(!motion.matches)frame=requestAnimationFrame(tick)
    }
    paint.current=()=>{if(visible)draw(performance.now())}
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()})
    const resize=new ResizeObserver(refresh)
    observer.observe(el);resize.observe(el)
    motion.addEventListener('change',refresh)
    return ()=>{observer.disconnect();resize.disconnect();cancelAnimationFrame(frame);motion.removeEventListener('change',refresh)}
  },[])
  useEffect(()=>{
    if(!playing)return
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0,previous=0
    const step=(now:number)=>{
      // Don't jump forward after a suspended tab or a slow frame.
      if(previous)elapsed.current+=Math.min(36,now-previous)
      previous=now
      if(elapsed.current>=holdMs+transitionMs){
        elapsed.current=0
        flushSync(()=>{
          setProgress(0)
          setResumeFrom(null)
          setIndex(i=>(i+1)%examples.length)
        })
      }else if(elapsed.current>holdMs&&!motion.matches){
        // Commit before paint so a subsequent pause cannot race a queued frame.
        flushSync(()=>setProgress((elapsed.current-holdMs)/transitionMs))
      }
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[playing,examples.length])
  const change=(i:number,n:number)=>{
    pause()
    select(i)
    showDetail('')
    if(values[i]===clamp(n))return
    setResumeFrom(null)
    setProgress(0)
    setEdit(prev=>{
      const base=prev?.values??values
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
  const pole=(i:number)=>values[i]===null?'No data':values[i]===0?'Neutral':leanLabels[axes[i].id][values[i]!>0?1:0]
  const easterEgg=settled.every(v=>(v??0)===0)&&settled.some(v=>v===0)?'Nothing Burger'
    :settled.every(v=>v===100)||settled.every(v=>v===-100)?'Smooth Brain'
    :null
  const decodeTick=moving&&playing?Math.max(1,Math.floor(progress*20)):0
  const display=progress>=.25?next:example
  const matches=edit||easterEgg?[]:display.shared.slice(0,3)
  const expanded=matches.find(m=>m.id===detail)
  const leader=edit?top[0]:display.top[0]
  const headline=easterEgg??(leader===undefined?'No clear lean':leanName(axes[leader].id,(edit?settled:display.values)[leader]!))
  const position=(y:number)=>{
    const r=canvas.current!.getBoundingClientRect()
    return (0.5-(y-r.top)/r.height)*100/amplitude
  }
  return <div className="live-profile">
    <div className="live-controls">
      <div className="live-headline">
        <small>{matches.length?'Shared positions':edit?'Simulated lean':'Leading lean'}</small>
        <div className="live-match" aria-live={playing?'off':'polite'}>
          {matches.length?matches.map((m,slot)=><button aria-label={m.label} type="button" key={m.id} className="live-type"
            aria-expanded={detail===m.id} aria-controls="hero-definition"
            onClick={()=>{pause();showDetail(detail===m.id?'':m.id)}}><Decode text={m.label} tick={decodeTick} slot={slot} total={matches.length}/></button>)
            :<strong aria-label={headline} data-commitment={easterEgg?undefined:axes[leader]?.id}><Decode text={headline} tick={decodeTick} slot={0} total={1}/></strong>}
        </div>
      </div>
      <button type="button" onClick={playing?pause:resume}>{playing?'Ⅱ  Pause':'Resume'}</button>
    </div>
    <div id="hero-definition" hidden={!expanded}>{expanded&&<><strong>{expanded.label}</strong> · {expanded.summary}</>}</div>
    <div className="live-field" onPointerDown={pause}
      onPointerMove={e=>{
        if(e.pointerType!=='mouse'||e.buttons!==0||drag.current)return
        const {left,width}=e.currentTarget.getBoundingClientRect()
        const i=Math.floor((e.clientX-left)*axes.length/width)
        if(i>=0&&i<axes.length&&i!==active)select(i)
      }}>
      <canvas ref={canvas} aria-hidden="true"/>
      {axes.map((a,i)=><button key={a.id} data-id={a.id} type="button" role="slider" aria-orientation="vertical"
        aria-label={a.name} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={rounded(values[i]??0)}
        aria-valuetext={signed(values[i])+' '+pole(i)} data-missing={values[i]===null}
        data-active={active===i}
        style={{width:100/axes.length+'%',left:(i+.5)*100/axes.length+'%',top:(50-(values[i]??0)*amplitude)+'%'}}
        onFocus={()=>{pause();select(i)}}
        onPointerDown={e=>{
          if(drag.current||e.button!==0)return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,index:i,offset:(values[i]??0)-position(e.clientY)}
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
          const n=rounded(values[i]??0),delta=e.shiftKey?10:1
          const keys:Record<string,number>={"0":0,ArrowUp:n+delta,ArrowRight:n+delta,ArrowDown:n-delta,ArrowLeft:n-delta,Home:-100,End:100,PageUp:n+10,PageDown:n-10}
          if(Object.hasOwn(keys,e.key)){e.preventDefault();change(i,keys[e.key])}
        }}/>)}
    </div>
    <div className="live-inspector">
      <div className="live-chosen">
        <label htmlFor="live-dimension">Adjust a point</label>
        <strong>{axis.name}</strong>
        <output htmlFor="live-value">{signed(values[active])}</output>
      </div>
      <select id="live-dimension" value={active} onChange={e=>{pause();select(Number(e.target.value))}}>
        {axes.map((a,i)=><option key={a.id} value={i}>{a.name} · {a.family}</option>)}
      </select>
      <div className="live-scale">
        <span>−100 · {low}</span>
        <input onPointerDown={pause} id="live-value" type="range" min={-100} max={100} value={rounded(values[active]??0)}
          aria-label={axis.name+' score'} aria-valuetext={signed(values[active])}
          onChange={e=>change(active,Number(e.target.value))}/>
        <span>{high} · +100</span>
      </div>
    </div>
  </div>
}
