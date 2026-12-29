import 'server-only'
import {createHash,randomUUID} from 'node:crypto'
import {cookies} from 'next/headers'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {createClient} from '@/lib/supabase-server'
import {uuid} from './submission'
export const table='polyaxis_v3_reports'
export async function owner(issue=false){
  const client=await createClient()
  const {data:{user},error}=await client.auth.getUser()
  if(error&&error.name!=='AuthSessionMissingError')throw Error('Session unavailable')
  if(user)return {user_id:user.id}
  const jar=await cookies()
  let key=jar.get('polyaxis-v3-owner')?.value
  if(!uuid(key)){
    if(!issue)return null
    key=randomUUID()
    jar.set('polyaxis-v3-owner',key,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:31536000})
  }
  return {browser_hash:createHash('sha256').update(key).digest('hex')}
}
export async function loadReport(id:string){
  if(!uuid(id))return null
  const who=await owner()
  if(!who)return null
  const {data,error}=await supabaseAdmin.from(table).select('id,bank_edition,revision,wording,payload,snapshot,created_at').eq('id',id).match(who).maybeSingle()
  if(error)throw Error('Unable to load report')
  return data
}
