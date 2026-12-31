'use client'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useEffect,useState} from 'react'
import {useAuth} from '@/contexts/AuthContext'
type Draft={revision:number,date:string}
type History={signedIn:boolean,records:{id:string,date:string,guest:boolean}[],guestDraft:Draft|null,accountDraft:Draft|null}

export default function D8Account({sessionId,compact=false}:{sessionId?:string,compact?:boolean}){
 const {user,loading}=useAuth()
 const [data,setData]=useState<History|null>(null)
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const [reload,refresh]=useState(0)
 const router=useRouter()
 useEffect(()=>{
   if(loading)return
   setData(null)
   const c=new AbortController()
   fetch('/api/d8/account',{cache:'no-store',signal:c.signal}).then(async res=>{
     if(!res.ok)throw Error()
     const result=await res.json()
     if(!c.signal.aborted)setData(result)
   }).catch(()=>{if(!c.signal.aborted)setNotice('Could not load saved genomes. Please reload.')})
   return ()=>c.abort()
 },[reload,sessionId,user?.id,loading])
 async function change(action:'delete'|'attach',id?:string){
   if(action==='delete'&&!window.confirm('Permanently delete this result and revoke its comparison link?'))return
   setBusy(true)
   try{
     const res=await fetch('/api/d8/account',{referrerPolicy:'strict-origin',mode:'same-origin',redirect:'error',method:action==='delete'?'DELETE':'POST',
       headers:{'content-type':'application/json','x-d8-action':action},
       body:JSON.stringify(id?{type:'result',id}:{type:'draft',revision:data?.guestDraft?.revision})})
     if(!res.ok)throw Error()
     if(action==='delete'){
       try{if(localStorage.getItem('d8.latest')===id)localStorage.removeItem('d8.latest')}catch{}
       if(sessionId){router.replace('/d8/history');return}
     }
     setNotice(action==='delete'?'Result deleted.':'Saved to your account.')
   }catch{setNotice('Could not change this record. Check your current history before retrying.')}
   finally{refresh(v=>v+1);setBusy(false)}
 }
 if(!data)return notice?<p role="alert">{notice}</p>:null
 const records=data.records.filter(r=>!sessionId||sessionId===r.id)
 if(sessionId&&!records.length)return null
 const draft=data.signedIn?data.accountDraft:data.guestDraft
 return <section className="mx-auto my-5 max-w-5xl rounded-xl border bg-white p-5 text-slate-900">
  <div className="flex flex-wrap justify-between gap-3">
    <h2 className="text-xl font-semibold">{sessionId?'Manage this result':'My political genomes'}</h2>
    {sessionId||compact?<Link href="/d8/history" className="underline">All genomes</Link>:<Link className="underline" href="/d8/survey">{draft?'Resume survey':'Start survey'}</Link>}
  </div>
  {!data.signedIn&&<p className="my-2 text-sm">Guest records are private to this browser. Sign in, then choose which ones to save to your account.</p>}
  {!sessionId&&data.signedIn&&data.guestDraft&&(data.accountDraft?
    <p className="my-2">You have two drafts. Resume the account draft here, or sign out to resume the guest draft. Neither has been overwritten.</p>:
    <button className="py-3 font-semibold underline" disabled={busy} onClick={()=>change('attach')}>Move this browser’s guest draft to my account</button>)}
  {!sessionId&&!records.length&&<p className="mt-2">No completed genomes yet.</p>}
  {records.slice(0,compact?3:undefined).map(r=><div key={r.id} className="mt-3 flex flex-wrap items-center gap-4 border-t pt-3">
    <Link className="mr-auto font-medium underline" href={'/d8/results/'+r.id}>{r.guest?'Guest':'Account'} · {new Date(r.date).toLocaleString()}</Link>
    {r.guest&&data.signedIn&&<button type="button" disabled={busy} className="py-2 underline" onClick={()=>change('attach',r.id)}>Save to my account</button>}
    <button type="button" disabled={busy} className="py-2 text-red-800 underline" onClick={()=>change('delete',r.id)}>Delete</button>
  </div>)}
  <div role="status">{notice}</div>
 </section>
}
