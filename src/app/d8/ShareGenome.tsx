'use client'
import { useEffect, useState, useRef, useCallback, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import {comparisonVersion,loadVersion} from './genome-model'
import {parseInvite,validGenome,type Genome} from '@/lib/d8/genome'
import {ShareStory,type Posted} from './ShareStory'
import type {Answers} from '@/lib/d8/bank'
import {clearPendingInvite,pendingInviteKey,readPendingInvite,savePendingInvite} from '@/lib/d8/pending-invite'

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
    try{savePendingInvite(localStorage,token)}catch{setProblem(true);return}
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
type DroppedFriend=Pick<SavedFriend,'id'|'label'>
type List={signedIn:boolean,friends:SavedFriend[],dropped:DroppedFriend[]}
const localKey='polyaxis.d8.friends'
function local():LocalFriend[]{
 const entries=JSON.parse(localStorage.getItem(localKey)||'[]')
 if(!Array.isArray(entries))throw Error()
 return entries.map(({id,label,code})=>({id,label,code}))
}
async function request<T=List>(method:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/d8/friends',{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method,cache:'no-store',headers:{'content-type':'application/json','x-d8-action':'friends'},body:body?JSON.stringify(body):undefined})
 if(!r.ok){
   const data=await r.json().catch(()=>null)
   throw Error(typeof data?.error==='string'?data.error:'')
 }
 return r.json()
}
type Props={id:string,result:{answers:Answers,scores:Record<string,unknown>,edition?:string},edition?:string,panelId:string,open:boolean,onInvite:()=>void,setFriends:Dispatch<SetStateAction<SavedFriend[]>>,onCompare:(id:string)=>void}
export function ShareGenome({id,result,edition,panelId,open,onInvite,onCompare,setFriends}:Props){
 const {user,loading}=useAuth()
 const [friends,list]=useState<SavedFriend[]>([])
 const [signedIn,account]=useState<boolean|null>(null)
 const [code,codeInput]=useState('')
 const [pendingToken,setPendingToken]=useState('')
 const [label,labelInput]=useState('')
 const [url,setUrl]=useState('')
 const [expires,setExpires]=useState('')
 const [recoverable,setRecoverable]=useState(false)
 const [enabled,setEnabled]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,status]=useState('')
 const [dropped,report]=useState<DroppedFriend[]>([])
 const [browserFriends,setBrowserFriends]=useState<LocalFriend[]>([])
 const appliedPending=useRef('')
 const pendingTimer=useRef<ReturnType<typeof setTimeout>>()
 const refreshScope=useRef({pending:Promise.resolve()})
 const base='/api/d8/sharing/'+encodeURIComponent(id)
 const syncPending=useCallback(function sync(){
   clearTimeout(pendingTimer.current)
   try{
     const invite=readPendingInvite(localStorage)
     const previous=appliedPending.current
     const token=invite?.token??''
     appliedPending.current=token
     setPendingToken(token)
     codeInput(current=>!current||current===previous?token:current)
     if(invite){
       if(token!==previous)onInvite()
       pendingTimer.current=setTimeout(sync,Math.max(1,invite.expiresAt-Date.now()))
     }
   }catch{}
 },[onInvite])
 const refresh=useCallback(()=>{
  const scope=refreshScope.current
  scope.pending=scope.pending.then(async()=>{
   if(scope!==refreshScope.current)return
   try{
     let state=await request('GET')
     if(scope!==refreshScope.current)return
     if(!state.signedIn){
       const entries=local()
       if(entries.length){
         state=await request('POST',{resolve:entries})
         if(scope!==refreshScope.current)return
         const missing=new Set(state.dropped.map(({id})=>id))
         if(missing.size)localStorage.setItem(localKey,JSON.stringify(local().filter(({id})=>!missing.has(id))))
       }
     }
     await Promise.all(state.friends.map(f=>loadVersion(f.snapshot?.version)))
     if(scope!==refreshScope.current)return
     if(!state.friends.every(f=>validGenome(f.snapshot)))throw Error()
     account(state.signedIn);list(state.friends);setFriends(current=>JSON.stringify(current)===JSON.stringify(state.friends)?current:state.friends)
     try{setBrowserFriends(state.signedIn?local():[])}catch{setBrowserFriends([])}
     if(state.dropped.length)report(current=>[...current,...state.dropped.filter(f=>!current.some(c=>c.id===f.id))])
   }catch{
     if(scope!==refreshScope.current)return
     list([]);setFriends([]);
     status('Unable to refresh saved friends. Reload to try again.')
   }
  })
  return scope.pending
 },[setFriends])
 useEffect(()=>{
   if(loading)return
   setFriends([]);list([]);setBrowserFriends([]);account(null);report([]);status('');setEnabled(false);setUrl('');setExpires('');setRecoverable(false);setBusy(false)
   const ctrl=new AbortController()
   try{localStorage.setItem(lastResult,id)}catch{}
   syncPending()
   void refresh()
   fetch(base,{cache:'no-store',signal:ctrl.signal}).then(async r=>{
     if(!r.ok)return
     const data=await r.json()
     if(ctrl.signal.aborted)return
     setEnabled(true);setExpires(data.expiresAt||'');setRecoverable(data.recoverable===true)
   }).catch(()=>{})
   const resume=()=>{if(!document.hidden){syncPending();void refresh()}}
   const sync=(event:StorageEvent)=>{
     if(event.key===localKey||event.key===null)void refresh()
     if(event.key===pendingInviteKey||event.key===null)syncPending()
   }
   window.addEventListener('pageshow',resume);window.addEventListener('storage',sync)
   document.addEventListener('visibilitychange',resume)
   return ()=>{ctrl.abort();clearTimeout(pendingTimer.current);refreshScope.current={pending:Promise.resolve()};window.removeEventListener('pageshow',resume);window.removeEventListener('storage',sync);document.removeEventListener('visibilitychange',resume)}
 },[id,base,refresh,syncPending,user?.id,loading,setFriends])
 async function update(remove?:string){
   if(signedIn===null)return
   const token=parseInvite(code,location.origin)
   const name=label.trim()
   if(!remove&&(!name||/[<>\x00-\x1f]/.test(name)||!token)){status('Enter a name and valid comparison code or link.');return}
   const scope=refreshScope.current
   setBusy(true)
   try{
     if(signedIn)await request<{ok:true}>(remove?'DELETE':'POST',remove?{id:remove}:{label:name,code:token})
     else if(remove)localStorage.setItem(localKey,JSON.stringify(local().filter(x=>x.id!==remove)))
     else if(token){
       if(local().some(x=>x.code===token))throw Error('This friend is already saved.')
       await request<{ok:true}>('POST',{guest:true,code:token,label:name})
       if(scope!==refreshScope.current)return
       const entries=local()
       if(entries.some(x=>x.code===token))throw Error('This friend is already saved.')
       localStorage.setItem(localKey,JSON.stringify([{id:crypto.randomUUID(),code:token,label:name},...entries]))
     }
     if(scope!==refreshScope.current)return
     if(!remove&&token){
       codeInput('');labelInput('')
       try{clearPendingInvite(localStorage,token);syncPending()}catch{}
     }
     status(remove?'Friend removed.':'Friend saved.')
     await refresh()
   }catch(error){
     if(scope===refreshScope.current)status(error instanceof Error&&error.message?error.message:remove?'Could not remove friend.':'Could not save this friend. Check the link and try again.')
   }finally{if(scope===refreshScope.current)setBusy(false)}
 }
 async function moveFriend(entry:LocalFriend){
   if(!user||!signedIn)return
   const scope=refreshScope.current
   setBusy(true)
   try{
     const result=await request<{ok:true;alreadySaved?:boolean}>('POST',{code:entry.code,label:entry.label,transferTo:user.id})
     if(scope!==refreshScope.current)return
     localStorage.setItem(localKey,JSON.stringify(local().filter(f=>f.id!==entry.id||f.code!==entry.code||f.label!==entry.label)))
     try{clearPendingInvite(localStorage,entry.code);syncPending()}catch{}
     status(result.alreadySaved?'This friend was already in your account. The browser copy was removed.':'Friend moved to your account.')
     await refresh()
   }catch(error){
     if(scope===refreshScope.current)status(error instanceof Error&&error.message?error.message:'Could not move this friend. Try again.')
   }finally{if(scope===refreshScope.current)setBusy(false)}
 }
  async function change(action:'create'|'recover'|'revoke'){
    if(action==='create'&&expires&&!window.confirm('Replace your comparison link? Everyone with the old link will lose access.'))return
    const scope=refreshScope.current
    setBusy(true)
    try{
      const r=await fetch(base,{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method:action==='revoke'?'DELETE':'POST',headers:{'x-d8-consent':action}})
      if(scope!==refreshScope.current)return
      if(action==='recover'&&r.status===404){
        const current=await fetch(base,{cache:'no-store'})
        if(!current.ok)throw Error()
        const data=await current.json()
        if(scope!==refreshScope.current)return
        setExpires(data.expiresAt||'');setRecoverable(data.recoverable===true)
        status('Could not recover this link. Check the current link options.')
        return
      }
      if(!r.ok)throw Error()
      const data=await r.json()
      if(scope!==refreshScope.current)return
      setExpires(data.expiresAt||'');setUrl(data.token?location.origin+'/d8/g/'+data.token:'')
      status(action==='recover'?'Your existing link is ready to copy.':action==='create'?'Link created. Anyone with the link can compare.':'Link revoked. Previously saved copies can still exist.')
    }catch{if(scope===refreshScope.current)status('Could not update the comparison link. Try again.')}
    finally{if(scope===refreshScope.current)setBusy(false)}
  }
  const posted=useCallback((link:Posted)=>{
    setExpires(link.expiresAt);setRecoverable(true);setUrl(location.origin+'/d8/g/'+link.token)
  },[])
  async function send(native:boolean){
    try{
      if(native&&navigator.share)await navigator.share({title:'Polyaxis',text:'Where do our political genomes overlap?',url})
      else{await navigator.clipboard.writeText(url);status('Link copied.')}
    }catch{status('You can copy the link below.')}
  }
  return <>
    {friends.some(f=>f.snapshot.version!==comparisonVersion(edition)) && <div className="d8g-dropped" role="status">
      Some saved friends have a different or unknown survey edition. Compare results from the same edition by updating both surveys and sharing the new links.
    </div>}
    {!!dropped.length&&<div role="status" className="d8g-dropped">{dropped.map(f=><p key={f.id}>{f.label}’s comparison link is no longer available. Ask them for a new link.</p>)}</div>}
    <section id={panelId} hidden={!open} className="card d8g-panel" aria-label="Share or compare">
      {open&&<ShareStory id={id} result={result} links={enabled} live={!!expires&&(recoverable||!!url)} onPosted={posted}/>}
      <p className="note my-3">Cards and links show your political positions, including named choices. Nearly every displayed position can reveal your exact answer to an individual survey question. For a chat or an article, <a className="underline" download="Polyaxis-wide.png" href={'/api/d8/card/'+encodeURIComponent(id)+'/wide'}>save the wide card</a>.</p>
      {enabled&&<>
        <h2>Comparison link</h2>
        <p className="note my-3">Anyone with a link can view your positions for 30 days. Direct comparisons require the same survey edition. Your matches stay private unless you choose to show them on a card or post. Follow-ups and cases stay private unless a tension card shows one. People and social platforms may keep copies after the link expires or is revoked.</p>
        <div className="flex gap-2 flex-wrap">
          {expires&&recoverable&&!url&&<button className={button} disabled={busy} onClick={()=>change('recover')}>Show existing link</button>}
          <button className={button} disabled={busy} onClick={()=>change('create')}>{expires?'Replace existing link':'Create comparison link'}</button>
          {expires&&<button className={button} disabled={busy} onClick={()=>change('revoke')}>Revoke link</button>}
          {url&&<><button className={button} onClick={()=>send(true)}>Invite friends</button><button className={button} onClick={()=>send(false)}>Copy link</button></>}
        </div>
        {expires&&!url&&!recoverable&&<p className="note mt-2">This link cannot be recovered. Replacing it gives you a new link and disables the old one.</p>}
        {expires&&<p className="note mt-2">Expires {new Date(expires).toLocaleDateString()}</p>}
        {url&&<input className="w-full p-2 border rounded mt-2" aria-label="Comparison link" readOnly value={url} onFocus={e=>e.target.select()}/>}
      </>}
      {signedIn!==null&&<>
        <h2>Saved friends</h2>
        <p className="note">{signedIn?'Saved privately to your account and available when you sign in on another device.':'Saved in this browser only. Anyone using this browser can access these links.'}</p>
        {!!browserFriends.length&&<details className="my-3">
          <summary>Friends saved in this browser · move to account to compare</summary>
          <p className="note my-2">Move friends you recognize to your account. Friends you leave here are available in this browser when signed out.</p>
          {browserFriends.map(friend=><div key={friend.id} className="flex items-center justify-between gap-2 py-1">
            <span>{friend.label}</span>
            <button type="button" className={button} disabled={busy||!user} onClick={()=>void moveFriend(friend)}>Move to my account</button>
          </div>)}
        </details>}
        {pendingToken&&<p className="note my-2">A comparison invite is waiting. <button type="button" className="underline" onClick={()=>{
          try{clearPendingInvite(localStorage,pendingToken);syncPending()}
          catch{status('Could not remove this invite. Try again.')}
        }}>Remove invite</button></p>}
        <form className="flex gap-2 flex-wrap my-3" onSubmit={e=>{e.preventDefault();void update()}}>
          <input aria-label="Friend label" className="min-w-0 flex-1 border rounded p-2" placeholder="Name for your list" value={label} onChange={e=>labelInput(e.target.value)} maxLength={48} required/>
          <input aria-label="Invite link or code" className="min-w-0 flex-1 border rounded p-2" autoComplete="off" placeholder="Paste link or code" value={code} onChange={e=>codeInput(e.target.value)} required/>
          <button className={button} disabled={busy||signedIn===null}>Add friend</button>
        </form>
        {friends.map(f=><div key={f.id} className="flex flex-wrap items-center gap-2 py-1"><span className="mr-auto break-all">{f.label}{f.snapshot.version!==comparisonVersion(edition) && ' · Different or unknown edition'}</span>
          {f.snapshot.version===comparisonVersion(edition)&&<button type="button" className={button} disabled={busy} onClick={()=>onCompare(f.id)}>Compare</button>}
          <button className={button} disabled={busy} onClick={()=>update(f.id)}>Remove</button></div>)}
      </>}
      <p role="status" className="note mt-2">{message}</p>
    </section>
  </>
}

