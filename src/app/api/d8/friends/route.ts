import {createHash} from 'node:crypto'
import {supabaseAdmin as db} from '@/lib/supabase-admin'
import {failure,reply} from '@/lib/d8/server'
import {claimStorage} from '@/lib/d8/storage'
import {sharing} from '@/lib/d8/invites'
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
    const {data,error}=await db.from('d8_genome_invites').select('token_hash,snapshot')
      .in('token_hash',rows.slice(i,i+40).map(x=>x.token_hash)).gt('expires_at',new Date().toISOString())
    if(error)throw error
    for(const row of data??[]){
      const valid=unpack(row.snapshot)
      if(valid)live.set(row.token_hash,valid)
    }
  }
  const friends=rows.flatMap(({id,label,token_hash})=>live.has(token_hash)?[{id,label,snapshot:live.get(token_hash)}]:[])
  const stale=rows.filter(r=>!live.has(r.token_hash)).map(r=>r.id)
  return {friends,stale}
}
export async function GET(){
 if(!sharing())return denied()
 try{
  const user=await claimStorage.userId()
  if(!user)return reply({signedIn:false,friends:[],dropped:0})
  const {data,error}=await db.from('d8_friends').select('id,label,token_hash').eq('user_id',user).order('created_at')
  if(error)throw error
  const {friends,stale}=await resolve(data??[])
  let dropped=0
  for(let i=0;i<stale.length;i+=40){
   const deleted=await db.from('d8_friends').delete().eq('user_id',user).in('id',stale.slice(i,i+40)).select('id')
   if(deleted.error)throw deleted.error
   dropped+=deleted.data.length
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
    return reply({signedIn:false,friends,dropped:stale.length})
  }
  const row=normalize(body)
  if(!row)return failure('Enter a valid name and invite code or link.',400)
  if(!user)return failure('Sign in first',401)
  if(!(await resolve([{...row,id:''}])).friends.length)return denied()
  const table=db.from('d8_friends')
  const result=await table.insert({...row,user_id:user})
  if(result.error?.code==='23505'){
    const {error}=await table.update({label:row.label}).eq('user_id',user).eq('token_hash',row.token_hash)
    if(error)throw error
  }else if(result.error)throw result.error
  return reply({ok:true})
 }catch{return failed()}
}
export function POST(req:Request){return write(req,false)}
export function DELETE(req:Request){return write(req,true)}
