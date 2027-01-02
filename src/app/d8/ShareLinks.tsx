'use client'
import {useState} from 'react'
import {lengths,type LinkKind,type ShareLink} from '@/lib/d8/link-model'

const words:Record<LinkKind,[string,string]>={
  results:['Read-only results','Your genome, matches, tensions and the answers behind them, including religion and personal beliefs. Visitors can compare theirs with it.'],
  compare:['Comparison only','Your positions, for friends to lay beside their own. Your matches stay private. Nearly every position can reveal your exact answer.'],
}
export async function linksRequest<T>(id:string,method:string,body?:unknown):Promise<T>{
  const r=await fetch('/api/d8/links/'+encodeURIComponent(id),{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method,cache:'no-store',
    headers:body?{'content-type':'application/json','x-d8-action':'links'}:undefined,body:body?JSON.stringify(body):undefined})
  const data=await r.json().catch(()=>null)
  if(!r.ok)throw Error(data?.error||'')
  return data
}
const day=(when:string)=>new Date(when).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
const last=(n:number)=>n===365?'Ends in 1 year':n===1?'Ends in 1 day':'Ends in '+n+' days'

/** What a new link opens. Used here and before a first Facebook or X post. */
export function KindChoice({value,onChange,name}:{value:LinkKind;onChange:(kind:LinkKind)=>void;name:string}){
  return <fieldset className="d8g-kinds"><legend>What people see</legend>
    {(Object.keys(words) as LinkKind[]).map(kind=><label key={kind}>
      <input type="radio" name={name} checked={value===kind} onChange={()=>onChange(kind)}/>
      <span><b>{words[kind][0]}</b><small>{words[kind][1]}</small></span>
    </label>)}
  </fieldset>
}

type Props={id:string;links:ShareLink[];setLinks:(links:ShareLink[])=>void}
export function ShareLinks({id,links,setLinks}:Props){
  const [kind,setKind]=useState<LinkKind>('results')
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
    const {link}=await linksRequest<{link:ShareLink}>(id,'POST',{kind,name,days:days?Number(days):null})
    setLinks([link,...links]);setName('');setDays('')
    return 'Link created. Anyone who has it can open it.'
  })
  const end=(link:ShareLink,value:string)=>run(async()=>{
    const {expiresAt}=await linksRequest<{expiresAt:string|null}>(id,'PATCH',{id:link.id,days:value==='never'?null:Number(value)})
    setLinks(links.map(x=>x.id===link.id?{...x,expiresAt}:x))
    return expiresAt?'This link now ends '+day(expiresAt)+'.':'This link now has no end date.'
  })
  const revoke=(link:ShareLink)=>{
    if(!window.confirm('Revoke this link? It stops working for everyone who has it.'))return
    void run(async()=>{
      await linksRequest(id,'DELETE',{id:link.id})
      setLinks(links.filter(x=>x.id!==link.id))
      return 'Link revoked. Copies people already saved can still exist.'
    })
  }
  return <div className="d8g-links">
    <h2>Links</h2>
    <p className="note">Anyone with a link can open it without signing in. A link has no end date unless you set one, and you can revoke it at any time.</p>
    {links.length>0&&<ul>{links.map(link=><li key={link.id}>
      <div><b>{words[link.kind][0]}</b>
        <small>{[link.posts?'Used in your Facebook and X posts':link.name&&'Shown as '+link.name,link.createdAt&&'Made '+day(link.createdAt)].filter(Boolean).join(' · ')||'Made earlier'}</small></div>
      <div className="d8g-linkdo">
        {link.path&&<><button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>void run(()=>copy(link))}>Copy link</button>
          <a className="d8g-pillbtn" href={link.path} target="_blank" rel="noreferrer">Open</a></>}
        {link.createdAt?<select aria-label={'End date for '+words[link.kind][0].toLowerCase()+' link'} disabled={busy} value={link.expiresAt?'set':'never'} onChange={e=>end(link,e.target.value)}>
          {link.expiresAt&&<option value="set" disabled>Ends {day(link.expiresAt)}</option>}
          <option value="never">No end date</option>
          {lengths.map(n=><option key={n} value={n}>{last(n)}</option>)}
        </select>:<small>Ends {day(link.expiresAt!)}</small>}
        <button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>revoke(link)}>Revoke</button>
      </div>
    </li>)}</ul>}
    <form onSubmit={e=>{e.preventDefault();void create()}}>
      <KindChoice name="link-kind" value={kind} onChange={setKind}/>
      <div className="d8g-linknew">
        {kind==='results'&&<label>Name visitors see (optional)<input value={name} maxLength={48} autoComplete="off" onChange={e=>setName(e.target.value)}/></label>}
        <label>End date<select value={days} onChange={e=>setDays(e.target.value)}><option value="">No end date</option>{lengths.map(n=><option key={n} value={n}>{last(n)}</option>)}</select></label>
        <button className="d8g-pillbtn" disabled={busy}>Create link</button>
      </div>
    </form>
    <p role="status" className="note">{message}</p>
  </div>
}
