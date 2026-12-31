import {route} from '@/lib/d8/bank'
import {randomUUID} from 'node:crypto'
export const dynamic='force-dynamic'
export const maxDuration=60
export async function GET(request:Request){
 if(process.env.VERCEL_ENV!=='preview'||process.env.D8_MODE!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview/d8-account-integration')return new Response(null,{status:404})
 const host='https://'+process.env.VERCEL_URL
 const token=process.env.VERCEL_OIDC_TOKEN||request.headers.get('x-vercel-oidc-token')
 if(!token||!host.endsWith('.vercel.app'))return Response.json({stage:'deployment identity unavailable'})
 const cookies=new Map<string,string>(), checks:string[]=[]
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
 const code=(await call('sharing/'+result,'POST',undefined,{'x-d8-consent':'create'})).token
 const body={resolve:[{id:randomUUID(),code,label:'Test'}]}
 const opts={'x-d8-action':'friends'}
 const list=await call('friends','POST',body,opts)
 if(Object.keys(list.friends[0].snapshot.positions).length!==412)throw Error('positions')
 await call('sharing/'+result,'DELETE',undefined,{'x-d8-consent':'revoke'})
 if((await call('friends','POST',body,opts)).dropped!==1)throw Error('revocation')
 }catch(e){failure=step+' '+(e instanceof Error&&/^\d+$/.test(e.message)?e.message:'failed')}
 try{
 if(result)await call('account','DELETE',{type:'result',id:result},{'x-d8-action':'delete'})
 else if(revision)await call('progress','DELETE',{version:'08.9',answers:{},revision})
 }catch{failure+=' cleanup failed'}
 return Response.json({checks,failure},{headers:{'Cache-Control':'private, no-store'}})
}