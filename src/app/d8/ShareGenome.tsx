'use client'
import { useEffect, useState, useRef, useCallback, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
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

export type SavedFriend={id:string,label:string,snapshot:Genome}
type LocalFriend={id:string,label:string,code:string}
type List={signedIn:boolean,friends:SavedFriend[],dropped:number}
const localKey='polyaxis.d8.friends'
function local():LocalFriend[]{
 const entries=JSON.parse(localStorage.getItem(localKey)||'[]')
 if(!Array.isArray(entries))throw Error()
 return entries.map(({id,label,code})=>({id,label,code}))
}
async function request(method:string,body?:unknown):Promise<List>{
 const r=await fetch('/api/d8/friends',{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method,cache:'no-store',headers:{'content-type':'application/json','x-d8-action':'friends'},body:body?JSON.stringify(body):undefined})
 if(!r.ok)throw Error()
 return r.json()
}
type Props={id:string,setFriends?:Dispatch<SetStateAction<SavedFriend[]>>,setFriend?:Dispatch<SetStateAction<Genome|null>>}
export function ShareGenome({id,setFriend,setFriends}:Props){
 const {user,loading}=useAuth()
 const [friends,list]=useState<SavedFriend[]>([])
 const [signedIn,account]=useState<boolean|null>(null)
 const [code,codeInput]=useState('')
 const [label,labelInput]=useState('')
 const [url,setUrl]=useState('')
 const [expires,setExpires]=useState('')
 const [enabled,setEnabled]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,status]=useState('')
 const [dropped,report]=useState(0)
 const panel=useRef<HTMLDetailsElement>(null)
 const sequence=useRef(0)
 const base='/api/d8/sharing/'+encodeURIComponent(id)
 const refresh=useCallback(async()=>{
   const run=++sequence.current
   try{
     let state=await request('GET')
     if(!state.signedIn){
       const entries=local()
       if(entries.length){
         state=await request('POST',{resolve:entries})
         if(run!==sequence.current)return
         const missing=entries.filter(x=>!state.friends.some(f=>f.id===x.id))
         if(missing.length)localStorage.setItem(localKey,JSON.stringify(local().filter(x=>!missing.some(m=>m.id===x.id))))
       }
     }
     if(run!==sequence.current)return
     if(!state.friends.every(f=>validGenome(f.snapshot)))throw Error()
     account(state.signedIn);list(state.friends);setFriends?.(current=>JSON.stringify(current)===JSON.stringify(state.friends)?current:state.friends)
     setFriend?.(state.friends[0]?.snapshot??null)
     if(state.dropped)report(state.dropped)
   }catch{
     if(run!==sequence.current)return
     list([]);setFriends?.([]);setFriend?.(null)
     status('Unable to refresh saved friends. Reload to try again.')
   }
 },[setFriends,setFriend])
 useEffect(()=>{
   if(loading)return
   setFriends?.([]);setFriend?.(null);list([]);account(null);report(0);status('');setEnabled(false);setUrl('')
   const ctrl=new AbortController()
   try{
     localStorage.setItem(lastResult,id)
     const invite=sessionStorage.getItem(pending)
     if(invite&&parseInvite(invite,location.origin)){
       codeInput(invite)
       if(panel.current)panel.current.open=true
     }
   }catch{}
   fetch(base,{cache:'no-store',signal:ctrl.signal}).then(async r=>{
     if(!r.ok)return
     const data=await r.json()
     if(ctrl.signal.aborted)return
     setEnabled(true);setExpires(data.expiresAt||'');void refresh()
   }).catch(()=>{})
   const resume=()=>{if(!document.hidden)void refresh()}
   const sync=(event:StorageEvent)=>{if(event.key===localKey)void refresh()}
   window.addEventListener('pageshow',resume);window.addEventListener('storage',sync)
   document.addEventListener('visibilitychange',resume)
   const invalidate=()=>{sequence.current+=1}
   return ()=>{ctrl.abort();invalidate();window.removeEventListener('pageshow',resume);window.removeEventListener('storage',sync);document.removeEventListener('visibilitychange',resume)}
 },[id,base,refresh,user?.id,loading,setFriend,setFriends])
 async function update(remove?:string){
   if(signedIn===null)return
   const token=parseInvite(code,location.origin)
   const name=label.trim()
   if(!remove&&(!name||/[<>\x00-\x1f]/.test(name)||!token)){status('Enter a name and valid comparison code or link.');return}
   setBusy(true)
   try{
     if(signedIn)await request(remove?'DELETE':'POST',remove?{id:remove}:{label:name,code:token})
     else if(remove)localStorage.setItem(localKey,JSON.stringify(local().filter(x=>x.id!==remove)))
     else if(token){
       const entry={id:crypto.randomUUID(),code:token,label:name}
       const test=await request('POST',{resolve:[entry]})
       if(!test.friends.length)throw Error()
       localStorage.setItem(localKey,JSON.stringify([entry,...local().filter(x=>x.code!==token)]))
     }
     if(!remove){codeInput('');labelInput('');try{sessionStorage.removeItem(pending)}catch{}}
     status(remove?'Friend removed.':'Friend saved. Select their name in the comparison menu.')
     await refresh()
   }catch{status(remove?'Could not remove friend.':'Could not save this friend. Check the link and try again.')}
   finally{setBusy(false)}
 }
  async function change(action:'create'|'revoke'){
    setBusy(true)
    try{
      const r=await fetch(base,{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method:action==='create'?'POST':'DELETE',headers:{'x-d8-consent':action}})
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
  return <section className="wrap py-3" aria-label="Genome sharing">
    {dropped>0&&<p role="status">{dropped} {dropped===1?'friend is':'friends are'} no longer sharing.</p>}
    <details ref={panel} className="card">
      <summary style={{cursor:'pointer',fontWeight:600}}>Share your genome · Compare with a friend</summary>
      <p className="note my-3">Save an image without creating a public link. Comparison links include all visible positions, including named choices. They exclude profile grades, follow-ups and cases.</p>
      <div className="flex flex-wrap gap-2">{(['wide','story'] as const).map(f=><a key={f} className={button} download={'Polyaxis-'+f+'.png'} href={'/api/d8/card/'+encodeURIComponent(id)+'/'+f}>{f==='wide'?'Download social card':'Download story'}</a>)}</div>
      {enabled&&<>
        <p className="note my-3">Anyone with a link can view and compare your political leanings for 30 days. Some views may be inferred from a single response. Many positions reveal your exact answer. Social platforms may keep copies.</p>
        <div className="flex gap-2 flex-wrap">
          <button className={button} disabled={busy} onClick={()=>change('create')}>{expires?'Replace existing link':'Create comparison link'}</button>
          {expires&&<button className={button} disabled={busy} onClick={()=>change('revoke')}>Revoke link</button>}
          {url&&<><button className={button} onClick={()=>send(true)}>Invite friends</button><button className={button} onClick={()=>send(false)}>Copy link</button></>}
        </div>
        {expires&&<p className="note mt-2">Expires {new Date(expires).toLocaleDateString()}</p>}
        {url&&<input className="w-full p-2 border rounded mt-2" aria-label="Comparison link" readOnly value={url} onFocus={e=>e.target.select()}/>}
        <h3 className="mt-5 font-semibold">Saved friends</h3>
        <p className="note">{signedIn?'Saved privately to your account.':'Saved in this browser only. Anyone using this browser can access these links.'}</p>
        <form className="flex gap-2 flex-wrap my-3" onSubmit={e=>{e.preventDefault();void update()}}>
          <input aria-label="Friend label" className="min-w-0 flex-1 border rounded p-2" placeholder="Name for your list" value={label} onChange={e=>labelInput(e.target.value)} maxLength={48} required/>
          <input aria-label="Invite link or code" className="min-w-0 flex-1 border rounded p-2" autoComplete="off" placeholder="Paste link or code" value={code} onChange={e=>codeInput(e.target.value)} required/>
          <button className={button} disabled={busy||signedIn===null}>Add friend</button>
        </form>
        {friends.map(f=><div key={f.id} className="flex items-center gap-2 py-1"><span className="mr-auto">{f.label}</span>
          {!setFriends&&<button className={button} onClick={()=>setFriend?.(f.snapshot)}>Compare</button>}
          <button className={button} disabled={busy} onClick={()=>update(f.id)}>Remove</button></div>)}
      </>}
      <p role="status" className="note mt-2">{message}</p>
    </details>
  </section>
}

