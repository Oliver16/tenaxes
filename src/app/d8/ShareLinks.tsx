'use client'
import {useState,type Dispatch,type SetStateAction} from 'react'
import {lengths,type ShareLink} from '@/lib/d8/link-model'

export async function linksRequest<T>(id:string,method:string,body?:unknown):Promise<T>{
  const r=await fetch('/api/d8/links/'+encodeURIComponent(id),{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method,cache:'no-store',
    headers:body?{'content-type':'application/json','x-d8-action':'links'}:undefined,body:body?JSON.stringify(body):undefined})
  const data=await r.json().catch(()=>null)
  if(!r.ok)throw Error(data?.error||'')
  return data
}
const title=(link:ShareLink)=>link.kind==='results'?'Read-only results':'Earlier comparison link'
export const day=(when:string)=>new Date(when).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
export const last=(n:number)=>n===365?'Ends in 1 year':n===1?'Ends in 1 day':'Ends in '+n+' days'

// Links, posts and the code can all change at once, so each change is made to the list as it then stands.
type Props={id:string;links:ShareLink[];setLinks:Dispatch<SetStateAction<ShareLink[]>>}
export function ShareLinks({id,links,setLinks}:Props){
  const [name,setName]=useState('')
  const [days,setDays]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  async function run(work:()=>Promise<string>){
    setBusy(true)
    try{setMessage(await work())}
    catch(error){setMessage(error instanceof Error&&error.message?error.message:'Could not update your links. Try again.')}
    finally{setBusy(false)}
  }
  async function copy(link:ShareLink){
    try{await navigator.clipboard.writeText(location.origin+link.path);return 'Link copied.'}
    catch{return 'Your browser blocked copying. Open the link and copy its address.'}
  }
  const create=()=>run(async()=>{
    const {link}=await linksRequest<{link:ShareLink}>(id,'POST',{kind:'results',name,days:days?Number(days):null})
    setLinks(now=>[link,...now]);setName('');setDays('')
    return 'Link created. Anyone who has it can open it.'
  })
  const end=(link:ShareLink,value:string)=>run(async()=>{
    const {expiresAt}=await linksRequest<{expiresAt:string|null}>(id,'PATCH',{id:link.id,days:value==='never'?null:Number(value)})
    setLinks(now=>now.map(x=>x.id===link.id?{...x,expiresAt}:x))
    return expiresAt?'This link now ends '+day(expiresAt)+'.':'This link now has no end date.'
  })
  const revoke=(link:ShareLink)=>{
    if(!window.confirm('Revoke this link? It stops working for everyone who has it.'))return
    void run(async()=>{
      await linksRequest(id,'DELETE',{id:link.id})
      setLinks(now=>now.filter(x=>x.id!==link.id))
      return 'Link revoked. Copies people already saved can still exist.'
    })
  }
  return <div className="d8g-links">
    <h2>Share your results</h2>
    <p className="note">A link opens a read-only copy of your genome, matches, tensions and the answers behind them, including religion and personal beliefs. Anyone with the link can open it without signing in. It has no end date unless you set one, and you can revoke it at any time.</p>
    {links.length>0&&<ul>{links.map(link=><li key={link.id}>
      <div><b>{title(link)}</b>
        <small>{[link.posts?'Used in your posts':link.name&&'Shown as '+link.name,link.createdAt&&'Made '+day(link.createdAt)].filter(Boolean).join(' · ')||'Made earlier'}</small></div>
      <div className="d8g-linkdo">
        {link.path&&<><button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>void run(()=>copy(link))}>Copy link</button>
          <a className="d8g-pillbtn" href={link.path} target="_blank" rel="noreferrer">Open</a></>}
        {link.createdAt?<select aria-label={'End date for '+title(link).toLowerCase()} disabled={busy} value={link.expiresAt?'set':'never'} onChange={e=>end(link,e.target.value)}>
          {link.expiresAt&&<option value="set" disabled>Ends {day(link.expiresAt)}</option>}
          <option value="never">No end date</option>
          {lengths.map(n=><option key={n} value={n}>{last(n)}</option>)}
        </select>:<small>Ends {day(link.expiresAt!)}</small>}
        <button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>revoke(link)}>Revoke</button>
      </div>
    </li>)}</ul>}
    <form onSubmit={e=>{e.preventDefault();void create()}}>
      <div className="d8g-linknew">
        <label>Name visitors see (optional)<input value={name} maxLength={48} autoComplete="off" onChange={e=>setName(e.target.value)}/></label>
        <label>End date<select value={days} onChange={e=>setDays(e.target.value)}><option value="">No end date</option>{lengths.map(n=><option key={n} value={n}>{last(n)}</option>)}</select></label>
        <button className="d8g-pillbtn" disabled={busy}>Create link</button>
      </div>
    </form>
    <p role="status" className="note">{message}</p>
  </div>
}
