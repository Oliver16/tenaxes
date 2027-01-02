'use client'
import {useEffect,useState,type Dispatch,type SetStateAction} from 'react'
import {lengths,showCode,type ShareLink} from '@/lib/d8/link-model'
import {day,last,linksRequest} from './ShareLinks'

type Props={id:string;links:ShareLink[];setLinks:Dispatch<SetStateAction<ShareLink[]>>}
/** The code a friend pastes to lay these positions beside their own. */
export function ShareCode({id,links,setLinks}:Props){
  const mine=links.find(x=>x.code)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [canSend,setCanSend]=useState(false)
  useEffect(()=>setCanSend(typeof navigator.share==='function'),[])
  async function run(work:()=>Promise<string>){
    setBusy(true)
    try{setMessage(await work())}
    catch(error){setMessage(error instanceof Error&&error.message?error.message:'Could not update your code. Try again.')}
    finally{setBusy(false)}
  }
  const create=()=>run(async()=>{
    const {link}=await linksRequest<{link:ShareLink}>(id,'POST',{kind:'compare'})
    setLinks(now=>[link,...now.filter(x=>x.id!==link.id)])
    return ''
  })
  const copy=(code:string)=>run(async()=>{
    try{await navigator.clipboard.writeText(showCode(code));return 'Code copied.'}
    catch{return 'Your browser blocked copying. Select the code to copy it.'}
  })
  const send=(code:string)=>navigator.share({text:'Compare our political genomes on '+location.host+'. My code is '+showCode(code)+'. Paste it under “Share or compare” on your results.'}).catch(()=>{})
  const end=(link:ShareLink,value:string)=>run(async()=>{
    const {expiresAt}=await linksRequest<{expiresAt:string|null}>(id,'PATCH',{id:link.id,days:value==='never'?null:Number(value)})
    setLinks(now=>now.map(x=>x.code?{...x,expiresAt}:x))
    return expiresAt?'Your code now ends '+day(expiresAt)+'.':'Your code now has no end date.'
  })
  const revoke=(link:ShareLink)=>{
    if(!window.confirm('Turn off this code? Friends who saved it will no longer see your positions.'))return
    void run(async()=>{
      await linksRequest(id,'DELETE',{id:link.id})
      setLinks(now=>now.filter(x=>!x.code))
      return 'Code turned off. You can get a new one.'
    })
  }
  return <div className="d8g-code">
    <p className="note">Give a friend your code and they can lay your positions beside their own. It shows your position on each belief, and nearly every one can reveal your exact answer. Your matches stay private.</p>
    {mine?.code?<div className="d8g-linkdo">
      <output aria-label="Your comparison code">{showCode(mine.code)}</output>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>void copy(mine.code!)}>Copy code</button>
      {canSend&&<button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>void send(mine.code!)}>Send</button>}
      <select aria-label="End date for your code" disabled={busy} value={mine.expiresAt?'set':'never'} onChange={e=>end(mine,e.target.value)}>
        {mine.expiresAt&&<option value="set" disabled>Ends {day(mine.expiresAt)}</option>}
        <option value="never">No end date</option>
        {lengths.map(n=><option key={n} value={n}>{last(n)}</option>)}
      </select>
      <button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>revoke(mine)}>Turn off</button>
    </div>:<button type="button" className="d8g-pillbtn" disabled={busy} onClick={()=>void create()}>Get my code</button>}
    <p role="status" className="note">{message}</p>
  </div>
}
