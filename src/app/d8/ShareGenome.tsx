'use client'
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import {parseInvite,validGenome,type Genome} from '@/lib/d8/genome'

const pending='d8.compare.token'
const lastResult='d8.latest'
const button='inline-flex items-center rounded-full border border-slate-400 px-4 py-2 text-sm font-semibold disabled:opacity-50'
export function Accept({token}:{token:string}){
  const router=useRouter()
  const [own,setOwn]=useState('')
  const [problem,setProblem]=useState(false)
  useEffect(()=>{
    try{
      const id=localStorage.getItem(lastResult)
      if(id&&/^[a-f0-9-]{36}$/.test(id))setOwn(id)
    }catch{}
  },[])
  function go(path:string){
    try{sessionStorage.setItem(pending,token)}catch{setProblem(true);return}
    router.push(path)
  }
  return <div className="flex flex-wrap gap-3">
    {own&&<button className={button} onClick={()=>go('/d8/results/'+own)}>Compare with my latest result</button>}
    <button className={button} onClick={()=>go('/d8/survey')}>Take the test and compare</button>
    <p className="w-full">Already have a result? You can also paste this link under “Compare with a friend” on your results page.</p>
    {problem&&<p role="alert">Your browser blocked storage. Copy this link and paste it into your results page.</p>}
  </div>
}

export function ShareGenome({id,setFriend}:{id:string;setFriend:Dispatch<SetStateAction<Genome|null>>}){
  const [url,setUrl]=useState('')
  const [input,setInput]=useState('')
  const [enabled,setEnabled]=useState(false)
  const [expires,setExpires]=useState('')
  const [message,status]=useState('')
  const [busy,setBusy]=useState(false)
  const [comparing,compare]=useState(false)
  const base='/api/d8/sharing/'+encodeURIComponent(id)
  useEffect(()=>{
    const ctrl=new AbortController()
    try{localStorage.setItem(lastResult,id)}catch{}
    setUrl('');setExpires('');setEnabled(false);setFriend(null);compare(false)
    fetch(base,{cache:'no-store',signal:ctrl.signal}).then(async res=>{
      if(res.ok){
        const data=await res.json()
        if(ctrl.signal.aborted)return
        setEnabled(true);setExpires(data.expiresAt||'')
      }
    }).catch(()=>{})
    return ()=>ctrl.abort()
  },[base,id,setFriend])
  useEffect(()=>{
    const ctrl=new AbortController()
    const restore=async()=>{
      let token=''
      try{token=sessionStorage.getItem(pending)||''}catch{}
      if(!token||!parseInvite(token,location.origin))return
      try{
        const r=await fetch('/api/d8/invites/'+token,{cache:'no-store',signal:ctrl.signal})
        if(!r.ok)throw Error()
        const g=await r.json()
        if(!validGenome(g))throw Error()
        if(!ctrl.signal.aborted){setFriend(g);compare(true);status('Comparing the bands you both have. Blank bands are left out.')}
      }catch{if(!ctrl.signal.aborted){setFriend(null);compare(false);status('Comparison unavailable. The link might have expired or been revoked.')}}
    }
    void restore()
    return ()=>ctrl.abort()
  },[id,setFriend,input])
  async function change(action:'create'|'revoke'){
    setBusy(true)
    try{
      const r=await fetch(base,{method:action==='create'?'POST':'DELETE',headers:{'x-d8-consent':action}})
      if(!r.ok)throw Error()
      const data=await r.json()
      setExpires(data.expiresAt||'');setUrl(data.token?location.origin+'/d8/g/'+data.token:'')
      status(data.token?'Link created. Anyone with the link can compare.':'Link revoked. Previously saved copies can still exist.')
    }catch{status('Could not change sharing. Please retry.')}
    finally{setBusy(false)}
  }
  async function send(native:boolean){
    try{
      if(native&&navigator.share)await navigator.share({title:'Polyaxis',text:'Where do our political genomes overlap?',url})
      else{await navigator.clipboard.writeText(url);status('Link copied.')}
    }catch{status('You can copy the link below.')}
  }
  function importLink(value:string){
    const token=parseInvite(value,location.origin)
    if(!token){status('Paste a valid Polyaxis invite link.');return}
    try{sessionStorage.setItem(pending,token);setInput(token+':'+Date.now())}
    catch{status('Allow session storage to import a comparison.')}
  }
  return <section className="wrap py-3" aria-label="Genome sharing">
    <details className="card" open={comparing||undefined}>
      <summary style={{cursor:'pointer',fontWeight:600}}>Share your genome · Compare with a friend</summary>
      <p className="note my-3">Save an image without creating a public link. Exports and both sides of a friend comparison exclude placements under review. Colors can differ from your private preview. Named choices stay private.</p>
      <div className="flex flex-wrap gap-2">{(['wide','story'] as const).map(f=><a key={f} className={button} download={'Polyaxis-'+f+'.png'} href={'/api/d8/card/'+encodeURIComponent(id)+'/'+f}>{f==='wide'?'Download social card':'Download story'}</a>)}</div>
      {enabled&&<>
        <p className="note my-3">Anyone with a link can view and compare your political leanings for 30 days. Some views may be inferred from a single response. Names, individual answers and profile matches are excluded. Social platforms may keep copies.</p>
        <div className="flex gap-2 flex-wrap">
          <button className={button} disabled={busy} onClick={()=>change('create')}>{expires?'Replace existing link':'Create comparison link'}</button>
          {expires&&<button className={button} disabled={busy} onClick={()=>change('revoke')}>Revoke link</button>}
          {url&&<><button className={button} onClick={()=>send(true)}>Invite friends</button><button className={button} onClick={()=>send(false)}>Copy link</button></>}
        </div>
        {expires&&<p className="note mt-2">Expires {new Date(expires).toLocaleDateString()}</p>}
        {url&&<input className="w-full p-2 border rounded mt-2" aria-label="Comparison link" readOnly value={url} onFocus={e=>e.target.select()}/>}
        <form className="flex gap-2 flex-wrap mt-4" onSubmit={e=>{e.preventDefault();importLink(String(new FormData(e.currentTarget).get('link')||''))}}>
          <input className="min-w-0 flex-1 border rounded px-3" aria-label="Friend’s link" placeholder="Paste a friend’s link" name="link" autoComplete="off" required/>
          <button className={button}>Compare with a friend</button>
        </form>
      </>}
      {comparing&&<button className={button+' mt-2'} onClick={()=>{try{sessionStorage.removeItem(pending)}catch{};setFriend(null);compare(false);status('Comparison removed.')}}>Remove comparison</button>}
      <p role="status" className="note mt-2">{message}</p>
    </details>
  </section>
}
