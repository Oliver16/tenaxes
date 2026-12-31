import {supabaseAdmin as db} from '@/lib/supabase-admin'
import {createServerClient} from '@supabase/ssr'
let ran=false
import {route} from '@/lib/d8/bank'
import {randomUUID} from 'node:crypto'
export const dynamic='force-dynamic'
export const maxDuration=60
export async function GET(request:Request){
 if(process.env.VERCEL_ENV!=='preview'||process.env.D8_MODE!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview/d8-account-integration')return new Response(null,{status:404})
 const host='https://'+process.env.VERCEL_URL
 const token=process.env.VERCEL_OIDC_TOKEN||request.headers.get('x-vercel-oidc-token')
 if(!token||!host.endsWith('.vercel.app'))return Response.json({stage:'deployment identity unavailable'})
 if(ran||Date.now()>Date.parse('2026-12-31T08:07:00Z'))return new Response(null,{status:404})
 ran=true
 let cookies=new Map<string,string>(), checks:string[]=[]
 let step='',result='',revision=0
 async function call(path:string,method='GET',body?:unknown,headers:Record<string,string>={},expected=200,privateJar=true){
  step=method+' '+path.split('/')[0]
  const res=await fetch(host+'/api/d8/'+path,{method,cache:'no-store',redirect:'manual',headers:{'x-vercel-trusted-oidc-idp-token':token!,origin:host,'content-type':'application/json',cookie:privateJar?[...cookies].map(([k,v])=>k+'='+v).join('; '):'',...headers},body:body?JSON.stringify(body):undefined})
  if(res.status!==expected)throw Error(String(res.status))
  if(privateJar)for(const v of res.headers.getSetCookie()){
   const [name,value]=v.split(';')[0].split('=')
   if(name.startsWith('__Host-polyaxis_d8_'))cookies.set(name,value)
  }
  checks.push(step+' '+expected)
  return await res.json()
 }
 let failure=''
 const ids:string[]=[]
 const guest=cookies
 async function login(tag:string){
  step='create '+tag
  const email='d8-preview-f17d91c2-'+tag+'@example.invalid',password=randomUUID()+randomUUID()
  const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true})
  if(error||!data.user)throw Error()
  ids.push(data.user.id)
  step='login '+tag
  const jar=new Map<string,string>()
  const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{cookies:{getAll:()=>[],setAll:all=>{for(const x of all)jar.set(x.name,x.value)}}})
  if((await client.auth.signInWithPassword({email,password})).error||!jar.size)throw Error()
  checks.push(step)
  return jar
 }
 const del={'x-d8-action':'delete'}
 let moved=false,claimed=false

 try{
 const answers:Record<string,string|string[]>={}
 for(const k of route({}).active)answers[k]='skip'
 answers['SO-09/Common/1']='licensed'
 answers['SO-09/Clarify/1']='exceptions'
 for(const k of route(answers).remaining)answers[k]='skip'
 const input={version:'08.9',revision:0,answers}
 await call('progress')
 revision=(await call('progress','PUT',input)).revision
 if(!revision||(await call('progress')).revision!==revision)throw Error('resume')
 await call('progress','PUT',input,{},409)
 result=(await call('submit','POST',{...input,revision},{},201)).sessionId
 if(!result)throw Error('submission')
 const saved=await call('results/'+result)
 if(Object.keys(saved.scores).length!==82||saved.answers['SO-09/Common/1']!=='licensed')throw Error('result')
 await call('results/'+result,'GET',undefined,{},404,false)
 if((await call('progress')).revision!==0)throw Error('draft')
 revision=(await call('progress','PUT',input)).revision
 const a=await login('a'),b=await login('b')
 cookies=new Map([...a,...guest])
 const attach={'x-d8-action':'attach'},item={type:'result',id:result}
 await call('account','POST',item,attach)
 moved=true
 await call('account','POST',{type:'draft',revision},attach)
 claimed=true
 cookies=guest
 await call('results/'+result,'GET',undefined,{},404)
 if((await call('progress')).revision)throw Error()
 cookies=a
 const hist=await call('account')
 if(!hist.signedIn||hist.records[0].id!==result||!hist.accountDraft)throw Error()
 await call('results/'+result)
 const draft=await call('progress')
 if(draft.answers['SO-09/Common/1']!=='licensed')throw Error()
 await call('progress','DELETE',{...input,revision:draft.revision})
 const code=(await call('sharing/'+result,'POST',undefined,{'x-d8-consent':'create'})).token
 cookies=b
 await call('results/'+result,'GET',undefined,{},404)
 await call('account','DELETE',item,del,404)
 if((await call('account')).records.length)throw Error()
 const opts={'x-d8-action':'friends'}
 await call('friends','POST',{label:'Tester',code},opts)
 const list=await call('friends')
 if(!list.signedIn||list.friends[0].label!=='Tester'||Object.keys(list.friends[0].snapshot.positions).length!==412)throw Error()
 await call('friends','DELETE',{id:list.friends[0].id},opts)
 if((await call('friends')).friends.length)throw Error()
 await call('friends','POST',{label:'Again',code:host+'/d8/g/'+code},opts)
 cookies=a
 if((await call('friends')).friends.length)throw Error()
 await call('sharing/'+result,'DELETE',undefined,{'x-d8-consent':'revoke'})
 cookies=b
 const dropped=await call('friends')
 if(dropped.dropped!==1||dropped.friends.length||(await call('friends')).dropped)throw Error()
 cookies=a
 await call('account','DELETE',item,del)
 if((await call('account')).records.length)throw Error()
 }catch(e){failure=step+' '+(e instanceof Error&&/^\d+$/.test(e.message)?e.message:'failed')}
 finally{
 cookies=guest
 try{if(!moved&&result)await call('account','DELETE',{type:'result',id:result},del)}catch{failure+=' guest result'}
 try{if(!claimed&&revision){const d=await call('progress');if(d.revision)await call('progress','DELETE',{version:'08.9',answers:{},revision:d.revision})}}catch{failure+=' guest draft'}
 for(const id of ids)try{if((await db.auth.admin.deleteUser(id)).error)throw Error();checks.push('removed fixture')}catch{failure+=' fixture cleanup'}
 }
 return Response.json({checks,failure},{headers:{'Cache-Control':'private, no-store'}})
}