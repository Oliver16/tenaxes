'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import profiles from '@/lib/v3/rc3-wave-examples.json'
import {signed,type Dimension} from '@/lib/results/wave'
import {signal} from './Artwork'


const strongest=(values:number[],recent:number[]=[])=>{
  const peak=Math.max(...values.map(Math.abs))
  const tied=(i:number)=>Math.abs(values[i])===peak
  return recent.find(tied)??values.findIndex((_,i)=>tied(i))
}
const lean=(values:number[])=>{const i=strongest(values);return (i+1)*Math.sign(values[i])}
const clamp=(n:number)=>Math.min(100,Math.max(-100,Math.round(n)))

export default function LiveProfile({axes}:{axes:Dimension[]}){
  const examples=useMemo(()=>profiles.map(p=>p.values)
    .filter((values,i,all)=>!i||lean(values)!==lean(all[i-1])),[])
  const cursor=useRef(0)
  const [{values,recent},setProfile]=useState({values:examples[0],recent:[] as number[]})
  const setExample=(values:number[])=>setProfile({values,recent:[]})
  const [playing,setPlaying]=useState(true)
  const [active,select]=useState(2)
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
      signal(ctx,el.clientWidth,el.clientHeight,motion.matches?0:now/1000,(active+.5)/values.length,values.map(n=>n/100))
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
    const step=(now:number)=>{
      if(!start)start=now
      const elapsed=now-start
      const i=cursor.current
      const next=(i+1)%examples.length
      if(elapsed>=2250){
        cursor.current=next
        setExample(examples[next])
        start=now
      }else if(elapsed>1600&&!motion.matches&&now-last>=30){
        last=now
        const t=(elapsed-1600)/650
        setExample(examples[i].map((v,k)=>Math.round(v+(examples[next][k]-v)*t*t*(3-2*t))))
      }
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[playing,examples])
  const change=(i:number,n:number)=>{
    setPlaying(false)
    select(i)
    setProfile(prev=>{
      const value=clamp(n)
      if(prev.values[i]===value)return prev
      return {
        values:prev.values.map((v,k)=>i===k?value:v),
        recent:[i,...prev.recent.filter(k=>k!==i)],
      }
    })
  }
  const axis=axes[active]
  const settled=playing?examples[cursor.current]:values
  const biggest=strongest(settled,recent)
  const lead=axes[biggest]
  const easterEgg=settled.every(v=>v===0)?'Nothing Burger'
    :settled.every(v=>v===100)||settled.every(v=>v===-100)?'Smooth Brain'
    :null
  const position=(y:number)=>{
    const r=canvas.current!.getBoundingClientRect()
    return (0.5-(y-r.top)/r.height)*100/.39
  }
  return <div className="live-profile">
    <div className="live-controls">
      <div><small>Strongest lean</small>
        <div className="live-match" aria-live={playing?'off':'polite'}>
          <strong key={easterEgg??lead.axis_id}>{easterEgg??(settled[biggest]>0?lead.pole_positive:lead.pole_negative)}</strong>
        </div>
      </div>
      <button onClick={()=>{if(!playing)setExample(examples[cursor.current]);setPlaying(!playing)}}>{playing?'Ⅱ  Pause':'Resume'}</button>
    </div>
    <div className="live-field" onPointerDown={()=>setPlaying(false)} onClick={()=>setPlaying(false)}>
      <canvas ref={canvas} aria-hidden="true"/>
      {axes.map((a,i)=><button key={a.axis_id} type="button" role="slider" aria-orientation="vertical"
        aria-label={a.name} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={values[i]}
        aria-valuetext={values[i]+' '+(values[i]>0?a.pole_positive:values[i]<0?a.pole_negative:'Neutral')}
        data-active={active===i}
        style={{left:(i+.5)*100/axes.length+'%',top:(50-values[i]*.39)+'%'}}
        onFocus={()=>select(i)} onPointerEnter={()=>{if(!drag.current)select(i)}}
        onPointerDown={e=>{
          if(drag.current||e.button!==0)return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,index:i,offset:values[i]-position(e.clientY)}
          setPlaying(false);select(i)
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
          const n=values[i],delta=e.shiftKey?10:1
          const keys:Record<string,number>={"0":0,ArrowUp:n+delta,ArrowRight:n+delta,ArrowDown:n-delta,ArrowLeft:n-delta,Home:-100,End:100,PageUp:n+10,PageDown:n-10}
          if(Object.hasOwn(keys,e.key)){e.preventDefault();change(i,keys[e.key])}
        }}/>)}
    </div>
    <div className="live-caption">
      <span>↕ Drag any point</span>
      <strong>{axis.name} <b>{signed(values[active]/100)}</b></strong>
      <span>↓ {axis.pole_negative} &nbsp; ↑ {axis.pole_positive}</span>
    </div>
    <div className="live-touch-controls">
      <label htmlFor="live-dimension">Adjust a dimension</label>
      <select id="live-dimension" value={active} onChange={e=>{setPlaying(false);select(Number(e.target.value))}}>
        {axes.map((a,i)=><option key={a.axis_id} value={i}>{a.name}</option>)}
      </select>
      <input type="range" min={-100} max={100} value={values[active]}
        aria-label={axis.name+' score'} aria-valuetext={signed(values[active]/100)}
        onChange={e=>change(active,Number(e.target.value))}/>
      <div><span>{axis.pole_negative}</span><span>{axis.pole_positive}</span></div>
    </div>
  </div>
}
