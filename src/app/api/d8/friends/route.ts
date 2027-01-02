import {createHash} from 'node:crypto'
import {supabaseAdmin as db} from '@/lib/supabase-admin'
import {failure,reply} from '@/lib/d8/server'
import {claimStorage,fetchResult} from '@/lib/d8/storage'
import {sharing,positionsBehind,sessionBehind} from '@/lib/d8/links'
import {parseInvite,unpack} from '@/lib/d8/genome'
import {privateResultId} from '@/lib/results/access-policy'
export const dynamic='force-dynamic'
type Row={id:string,label:string,token_hash:string}
const digest=(code:string)=>createHash('sha256').update(code).digest('hex')
const denied=()=>failure('Unavailable',404)
const failed=()=>failure('Could not refresh friends. Try again.',503)
async function resolve(rows:Row[]){
  const live=new Map<string,unknown>()
  for(let i=0;i<rows.length;i+=40){
    const {data,error}=await db.from('d8_genome_invites').select('token_hash,snapshot,d8_results(edition:answers->>__wording)')
      .in('token_hash',rows.slice(i,i+40).map(x=>x.token_hash)).gt('expires_at',new Date().toISOString())
    if(error)throw error
    for(const row of data??[]){
      const valid=unpack(row.snapshot,row.d8_results)
      if(valid)live.set(row.token_hash,valid)
    }
    for(const [key,positions] of await positionsBehind(rows.slice(i,i+40).map(x=>x.token_hash)))live.set(key,positions)
  }
  const friends=rows.flatMap(({id,label,token_hash})=>live.has(token_hash)?[{id,label,snapshot:live.get(token_hash)}]:[])
  const stale=rows.filter(r=>!live.has(r.token_hash)).map(({id,label})=>({id,label}))
  return {friends,stale}
}
export async function GET(){
 if(!sharing())return denied()
 try{
  const user=await claimStorage.userId()
  if(!user)return reply({signedIn:false,friends:[],dropped:[]})
  const {data,error}=await db.from('d8_friends').select('id,label,token_hash').eq('user_id',user).order('created_at')
  if(error)throw error
  const {friends,stale}=await resolve(data??[])
  const dropped:Pick<Row,'id'|'label'>[]=[]
  for(let i=0;i<stale.length;i+=40){
   const ids=stale.slice(i,i+40).map(({id})=>id)
   const deleted=await db.from('d8_friends').delete().eq('user_id',user).in('id',ids).select('id,label')
   if(deleted.error)throw deleted.error
   dropped.push(...deleted.data)
  }
  return reply({signedIn:true,friends,dropped})
 }catch{return failed()}
}
async function write(req:Request,remove:boolean){
 if(!sharing())return denied()
 const origin=new URL(req.url).origin
 if(req.headers.get('origin')!==origin||req.headers.get('x-d8-action')!=='friends')return failure('Request denied',403)
 if(!req.headers.get('content-type')?.startsWith('application/json'))return failure('Expected JSON',415)
 const raw=await req.text()
 if(raw.length>32768)return failure('Request too large',413)
 let body
 try{body=JSON.parse(raw)}catch{return failure('Invalid request',400)}
 try{
  const user=await claimStorage.userId()
  if(remove){
   if(!user||!privateResultId.test(body?.id))return denied()
   const {error}=await db.from('d8_friends').delete().eq('user_id',user).eq('id',body.id)
   if(error)throw error
   return reply({ok:true})
  }
  const normalize=(v:{label:string,code:string})=>{
    const code=typeof v?.code==='string'&&parseInvite(v.code,origin)
    const label=typeof v?.label==='string'&&v.label.trim()
    if(!code||!label||label.length>48||/[<>\x00-\x1f]/.test(label))return null
    return {label,token_hash:digest(code)}
  }
  if(Array.isArray(body?.resolve)){
    if(user)return failure('Sign-in state changed',409)
    const rows:Row[]=[]
    for(const v of body.resolve){
      const row=normalize(v)
      if(!row||!privateResultId.test(v.id))return failure('Invalid entry',400)
      rows.push({...row,id:v.id})
    }
    const {friends,stale}=await resolve(rows)
    return reply({signedIn:false,friends,dropped:stale})
  }
  const row=normalize(body)
  if(!row)return failure('Enter a valid name and invite code or link.',400)
  if(body.transferTo!==undefined&&(!user||body.transferTo!==user||body.guest===true))
   return failure('Sign-in state changed. Try again.',409)
  if(body.guest===true?user:!user)return failure('Sign-in state changed. Try again.',409)
  const {data:invite,error}=await db.from('d8_genome_invites').select('session_id,snapshot')
    .eq('token_hash',row.token_hash).gt('expires_at',new Date().toISOString()).maybeSingle()
  if(error)throw error
  const source=invite?unpack(invite.snapshot)&&invite.session_id:await sessionBehind(row.token_hash)
  if(!source)return failure('This comparison link is no longer available. Ask your friend for a new link.',404)
  if(await fetchResult(source))return failure('This is your own comparison link.',409)
  if(user){
   const {error}=await db.from('d8_friends').insert({...row,user_id:user})
   if(error?.code==='23505')return body.transferTo===user?reply({ok:true,alreadySaved:true}):failure('This friend is already saved.',409)
   if(error)throw error
  }
  return reply({ok:true})
 }catch{return failed()}
}
export function POST(req:Request){return write(req,false)}
export function DELETE(req:Request){return write(req,true)}
