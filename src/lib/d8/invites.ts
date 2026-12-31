import 'server-only'
import {randomBytes,createHash} from 'node:crypto'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {fetchResult} from './storage'
import {snapshot,validGenome,tokenPattern,unpack} from './genome'
import {enabled} from './server'

export function sharing(){return enabled()&&process.env.D8_SHARING==='on'}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex')
export async function readInvite(token:string){
  if(!sharing()||!tokenPattern.test(token))return null
  const {data,error}=await supabaseAdmin.from('d8_genome_invites').select('snapshot')
    .eq('token_hash',hash(token)).gt('expires_at',new Date().toISOString()).maybeSingle()
  if(error)throw Error('Share unavailable')
  return unpack(data?.snapshot)
}
export async function manageInvite(id:string,action:'create'|'revoke'|'status'){
  if(!sharing())return null
  const row=await fetchResult(id)
  if(!row)return null
  const db=supabaseAdmin.from('d8_genome_invites')
  if(action==='status'){
    const {data,error}=await db.select('expires_at').eq('session_id',id).gt('expires_at',new Date().toISOString()).maybeSingle()
    if(error)throw Error('Lookup failed')
    return {expiresAt:data?.expires_at??null}
  }
  if(action==='revoke'){
    const {error}=await db.delete().eq('session_id',id)
    if(error)throw Error('Revocation failed')
    return {expiresAt:null}
  }
  const token=randomBytes(32).toString('hex')
  const expiresAt=new Date(Date.now()+30*86400000).toISOString()
  const projection=snapshot(row.answers)
  if(!validGenome(projection))throw Error('Invalid projection')
  const {error}=await db.upsert({session_id:id,token_hash:hash(token),expires_at:expiresAt,
    snapshot:{version:'08.9',key:projection.version,bands:projection.positions}},{onConflict:'session_id'})
  if(error)throw Error('Share failed')
  return {token,expiresAt}
}
