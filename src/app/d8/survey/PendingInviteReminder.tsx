'use client'

import {useEffect,useState} from 'react'
import {clearPendingInvite,pendingInviteKey,readPendingInvite} from '@/lib/d8/pending-invite'

export default function PendingInviteReminder(){
  const [token,setToken]=useState('')
  const [error,setError]=useState(false)
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>|undefined
    function refresh(){
      clearTimeout(timer)
      try{
        const invite=readPendingInvite(localStorage)
        setToken(invite?.token??'')
        if(invite)timer=setTimeout(refresh,Math.max(1,invite.expiresAt-Date.now()))
      }catch{setToken('')}
    }
    function sync(event:StorageEvent){if(event.key===pendingInviteKey||event.key===null)refresh()}
    refresh()
    window.addEventListener('storage',sync)
    window.addEventListener('pageshow',refresh)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('storage',sync)
      window.removeEventListener('pageshow',refresh)
    }
  },[])
  if(!token)return null
  return <aside className="mx-auto max-w-4xl px-5 pt-4" aria-label="Pending comparison invite">
    <div className="rounded-lg border border-slate-300 p-3">
      <p>You have a comparison invite. Finish the survey to use it on your results page.</p>
      <button type="button" className="mt-1 underline" onClick={()=>{
        try{clearPendingInvite(localStorage,token);setToken(readPendingInvite(localStorage)?.token??'');setError(false)}
        catch{setError(true)}
      }}>Remove invite from this browser</button>
      {error&&<p role="alert">The invite could not be removed. Try again.</p>}
    </div>
  </aside>
}
