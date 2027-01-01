import 'server-only'
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {fetchResult} from './storage'
import {snapshot,validGenome,tokenPattern,unpack} from './genome'
import {enabled} from './server'

export function sharing(){return enabled()&&process.env.D8_SHARING==='on'}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex')
export type InviteAction='create'|'recover'|'revoke'|'status'

function signedToken(id:string,expiresAt:string){
  const secret=process.env.D8_INVITE_SECRET||process.env.D8_SCORER_SECRET
  if(!secret||secret.length<32)return null
  return createHmac('sha256',secret)
    .update(JSON.stringify(['polyaxis-d8-invite-v1',id,Date.parse(expiresAt)]))
    .digest('hex')
}

export async function readInvite(token:string){
  if(!sharing()||!tokenPattern.test(token))return null
  const {data,error}=await supabaseAdmin.from('d8_genome_invites').select('snapshot,d8_results(edition:answers->>__wording)')
    .eq('token_hash',hash(token)).gt('expires_at',new Date().toISOString()).maybeSingle()
  if(error)throw Error('Share unavailable')
  return unpack(data?.snapshot,data?.d8_results)
}
export async function manageInvite(id:string,action:InviteAction){
  if(!sharing())return null
  const row=await fetchResult(id)
  if(!row)return null
  const db=supabaseAdmin.from('d8_genome_invites')
  if(action==='revoke'){
    const {error}=await db.delete().eq('session_id',id)
    if(error)throw Error('Revocation failed')
    return {expiresAt:null}
  }
  const {data,error:lookupError}=await db.select('expires_at,token_hash').eq('session_id',id).maybeSingle()
  if(lookupError)throw Error('Lookup failed')
  const now=Date.now()
  const previousExpiry=data?Date.parse(data.expires_at):0
  if(action==='status'||action==='recover'){
    if(!data||previousExpiry<=now)return action==='status'?{expiresAt:null,recoverable:false}:null
    const token=signedToken(id,data.expires_at)
    const recoverable=!!token&&timingSafeEqual(Buffer.from(hash(token),'hex'),Buffer.from(data.token_hash,'hex'))
    if(action==='status')return {expiresAt:data.expires_at,recoverable}
    return recoverable?{token,expiresAt:data.expires_at}:null
  }
  // A replacement within the same millisecond must still change the token.
  const expiresAt=new Date(Math.max(now+30*86400000,previousExpiry+1)).toISOString()
  const token=signedToken(id,expiresAt)??randomBytes(32).toString('hex')
  const projection=snapshot(row.answers,row.edition)
  if(!validGenome(projection))throw Error('Invalid projection')
  const {error}=await db.upsert({session_id:id,token_hash:hash(token),expires_at:expiresAt,
    snapshot:{version:'08.9',key:projection.version,bands:projection.positions}},{onConflict:'session_id'})
  if(error)throw Error('Share failed')
  return {token,expiresAt}
}
