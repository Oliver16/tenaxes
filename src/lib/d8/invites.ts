import 'server-only'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {fetchResult} from './storage'
import {snapshot,validGenome,tokenPattern,unpack} from './genome'
import {createLink,hash,listLinks,openLink,sharing,sign} from './links'
import {linkPath,type LinkKind} from './link-model'
import {catalogFor} from './catalogs'
import {editionKey} from './edition'
import {plain} from '@/app/d8/reconcile'
import {buildStory,defaultPicks,MAX_PICKS,pickMatches,type StoryLabel} from '@/app/d8/story'

export {sharing}
export type InviteAction='create'|'recover'|'revoke'|'status'

const signedToken=(id:string,expiresAt:string)=>sign(['polyaxis-d8-invite-v1',id,Date.parse(expiresAt)])

// The matches someone chose to put on a post travel in its link, signed for that one link. So the stored snapshot still
// holds positions only, nobody can write a label onto another person's card, and revoking the link takes them with it.
const labelSignature=(token:string,list:string)=>sign(['polyaxis-d8-post-v1',token,list])?.slice(0,32)
// Someone who takes every match off a post has chosen that too, so it is said and not left out.
const NONE='none'
export function postQuery(token:string,matches:{id:string;grade:string}[]){
  const list=matches.map(m=>(m.grade==='full'?'f-':'q-')+m.id).join('~')||NONE
  const signature=labelSignature(token,list)
  return signature?'?m='+encodeURIComponent(list+'~'+signature):''
}
/** The matches a link was signed with, which can be none. Null when it carries no list, or one that was altered. */
export function readLabels(token:string,version:string,m:unknown):StoryLabel[]|null{
  if(typeof m!=='string'||m.length>600)return null
  const cut=m.lastIndexOf('~'), list=m.slice(0,cut), signature=m.slice(cut+1)
  const expected=cut>0?labelSignature(token,list):undefined
  if(!expected||!/^[a-f0-9]{32}$/.test(signature)||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return null
  if(list===NONE)return []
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
  if(data)return unpack(data.snapshot,data.d8_results)
  const link=await openLink(token)
  return link&&snapshot(link.answers,link.edition)
}
/** What a link's preview names: the matches chosen for a post, or, where the whole result is public, its first few. */
export async function previewLabels(token:string,version:string,m:unknown):Promise<StoryLabel[]>{
  const chosen=readLabels(token,version,m)
  if(chosen)return chosen
  const link=await openLink(token)
  if(link?.kind!=='results')return []
  const {matches}=buildStory(link)
  return pickMatches(matches,defaultPicks(matches)).map(({name,grade})=>({name,grade}))
}
/** The earlier kind of comparison link, one for each result. The results page no longer makes them, but those out there still work. */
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

/** The link behind someone's Facebook and X posts: the one they already have, or a new one, with the chosen matches added. */
export async function postLink(id:string,picks:unknown,confirmed:boolean,kind:LinkKind){
  const links=await listLinks(id), row=links&&await fetchResult(id)
  if(!row)return null
  let link=links.find(x=>x.posts)
  // The page may still show a link that has since been revoked. A new one is public, so it is always asked for.
  if(!link&&!confirmed)return {confirm:true as const}
  if(!link){
    const made=await createLink(id,{kind,name:null,expiresAt:null,posts:true})
    if(!made)return null
    if(made==='full')return {full:true as const}
    link=made
  }
  return {link,path:linkPath(link.kind,link.token)+postQuery(link.token,pickMatches(buildStory(row).matches,picks))}
}
