import 'server-only'
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {fetchResult} from './storage'
import {snapshot,validGenome,tokenPattern,unpack} from './genome'
import {enabled} from './server'
import {catalogFor} from './catalogs'
import {editionKey} from './edition'
import {plain} from '@/app/d8/reconcile'
import {buildStory,MAX_PICKS,pickMatches,type StoryLabel} from '@/app/d8/story'

export function sharing(){return enabled()&&process.env.D8_SHARING==='on'}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex')
export type InviteAction='create'|'recover'|'revoke'|'status'

function sign(parts:unknown[]){
  const secret=process.env.D8_INVITE_SECRET||process.env.D8_SCORER_SECRET
  if(!secret||secret.length<32)return null
  return createHmac('sha256',secret).update(JSON.stringify(parts)).digest('hex')
}
const signedToken=(id:string,expiresAt:string)=>sign(['polyaxis-d8-invite-v1',id,Date.parse(expiresAt)])

// The matches someone chose to put on a post travel in its link, signed for that one link. So the stored snapshot still
// holds positions only, nobody can write a label onto another person's card, and revoking the link takes them with it.
const labelSignature=(token:string,list:string)=>sign(['polyaxis-d8-post-v1',token,list])?.slice(0,32)
export function postQuery(token:string,matches:{id:string;grade:string}[]){
  if(!matches.length)return ''
  const list=matches.map(m=>(m.grade==='full'?'f-':'q-')+m.id).join('~')
  const signature=labelSignature(token,list)
  return signature?'?m='+encodeURIComponent(list+'~'+signature):''
}
export function readLabels(token:string,version:string,m:unknown):StoryLabel[]{
  if(typeof m!=='string'||m.length>600)return []
  const cut=m.lastIndexOf('~'), list=m.slice(0,cut), signature=m.slice(cut+1)
  const expected=cut>0?labelSignature(token,list):undefined
  if(!expected||!/^[a-f0-9]{32}$/.test(signature)||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return []
  const edition=version.split('/')[1]
  const catalog=catalogFor(edition==='original'||!editionKey(edition)?undefined:edition)
  const names:Record<string,string>={...catalog.names,...catalog.stances?.names}
  return list.split('~').slice(0,MAX_PICKS).flatMap(item=>{
    const name=names[item.slice(2)]
    return name?[{name:plain(name),grade:item[0]==='f'?'full' as const:'qualified' as const}]:[]
  })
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

/** The link behind a Facebook or X post: the live comparison link, or a new one, with the chosen matches added. */
export async function postLink(id:string,picks:unknown,confirmed:boolean){
  const status=await manageInvite(id,'status')
  if(!status)return null
  // An old link that cannot be shown again is never replaced without asking, because friends may be using it.
  if(status.expiresAt&&!('recoverable' in status&&status.recoverable))return {replace:true as const}
  // The page may still show a link that has since expired or been revoked. A new one is public, so it is always asked for.
  if(!status.expiresAt&&!confirmed)return {confirm:true as const}
  const link=await manageInvite(id,status.expiresAt?'recover':'create')
  const row=await fetchResult(id)
  if(!link||!('token' in link)||!link.token||!row)return null
  return {token:link.token,expiresAt:link.expiresAt,path:'/d8/g/'+link.token+postQuery(link.token,pickMatches(buildStory(row).matches,picks))}
}
