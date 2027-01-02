'use client'
import {useEffect,useRef,useState} from 'react'
import {loadEdition} from '@/lib/d8/cases-3'
import {questionsForEdition} from '@/lib/d8/survey-questions'
import {buildGenome} from '../../genome-model'
import {mount} from '../../genome-view'
import '../../genome.css'
import '../../results-top.css'

/** Someone else's result, drawn by the same view as their own page, with nothing on it to edit. */
export default function PublicGenome({token}:{token:string}){
  const host=useRef<HTMLDivElement>(null)
  const [state,setState]=useState<'loading'|'ready'|'failed'>('loading')
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    const stop=new AbortController()
    let unmount:(()=>void)|undefined
    setState('loading')
    fetch('/api/d8/public/'+token,{signal:stop.signal,cache:'no-store'}).then(async r=>{
      if(!r.ok)throw Error()
      const {edition,answers,scores}=await r.json()
      await loadEdition(edition,'results')
      if(stop.signal.aborted||!host.current)return
      const {D,C}=buildGenome(answers,scores,edition?questionsForEdition(edition):undefined,edition)
      // Notes written for the person who answered stay on their own page.
      for(const person of D.people)delete person.applications
      unmount=mount(host.current,D,C)
      setState('ready')
    }).catch(()=>{if(!stop.signal.aborted)setState('failed')})
    return ()=>{stop.abort();unmount?.()}
  },[token,attempt])
  return <>
    {state!=='ready'&&<div className="wrap d8g-state"><div className="card" role={state==='failed'?'alert':'status'}>
      {state==='loading'?<p>Reading this genome…</p>:<><p>These results could not be loaded.</p><button type="button" className="d8g-btn" style={{marginTop:14}} onClick={()=>setAttempt(n=>n+1)}>Try again</button></>}
    </div></div>}
    <div ref={host} className="d8g-view" role="region" aria-label="Shared survey result"/>
  </>
}
