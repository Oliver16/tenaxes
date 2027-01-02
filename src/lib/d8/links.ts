import 'server-only'
import {createHash,createHmac,randomUUID} from 'node:crypto'
import {supabaseAdmin as db} from '@/lib/supabase-admin'
import {fetchResult,openStored} from './storage'
import {snapshot,validGenome,tokenPattern,type Genome} from './genome'
import {enabled} from './server'
import {codeLetters,codePattern,linkPath,type LinkKind,type ShareLink} from './link-model'

export const sharing=()=>enabled()&&process.env.D8_SHARING==='on'
/** How a link or code is looked up. A code is short enough to guess at from a stolen table, so its hash is keyed. */
export const hash=(token:string)=>codePattern.test(token)&&sign(['polyaxis-d8-code-hash-v1',token])||createHash('sha256').update(token).digest('hex')
export function sign(parts:unknown[]){
  const secret=process.env.D8_INVITE_SECRET||process.env.D8_SCORER_SECRET
  if(!secret||secret.length<32)return null
  return createHmac('sha256',secret).update(JSON.stringify(parts)).digest('hex')
}
// Worked out from the row, never stored. So a link can always be shown to its owner again, changing its end date does not
// change it, and the database alone opens nothing. A revoked link's id is never used twice.
const tokenOf=(id:string)=>sign(['polyaxis-d8-link-v1',id])
/** Sixty bits of the same kind of secret, as twelve characters. */
function codeOf(id:string){
  const secret=sign(['polyaxis-d8-code-v1',id])
  if(!secret)return null
  let bits=BigInt('0x'+secret.slice(0,15)), code=''
  for(let i=0;i<12;i++){code=codeLetters[Number(bits&BigInt(31))]+code;bits>>=BigInt(5)}
  return code
}
const live=()=>'expires_at.is.null,expires_at.gt."'+new Date().toISOString()+'"'
const MAX_LINKS=20
type Row={id:string;token_hash:string;kind:LinkKind;name:string|null;for_posts:boolean;expires_at:string|null;created_at:string}
const columns='id,token_hash,kind,name,for_posts,expires_at,created_at'
function show(row:Row):ShareLink[]{
  // A few comparison links were made before codes were. They stay links.
  const code=row.kind==='compare'?codeOf(row.id):null, made=code!==null&&hash(code)===row.token_hash
  const token=made?code:tokenOf(row.id)
  return token?[{id:row.id,kind:row.kind,code:made?code:null,name:row.name,posts:row.for_posts,expiresAt:row.expires_at,createdAt:row.created_at,token,path:made?'':linkPath(row.kind,token)}]:[]
}

/** Every link someone has to their own result. Null unless the result is theirs. */
export async function listLinks(id:string):Promise<ShareLink[]|null>{
  if(!sharing()||!await fetchResult(id))return null
  const {data,error}=await db.from('d8_share_links').select(columns).eq('session_id',id).or(live()).order('created_at',{ascending:false})
  if(error)throw Error('Lookup failed')
  return (data as Row[]).flatMap(show)
}
export type NewLink={kind:LinkKind;name:string|null;expiresAt:string|null;posts?:boolean}
export async function createLink(session:string,{kind,name,expiresAt,posts=false}:NewLink):Promise<ShareLink|'full'|null>{
  const row=sharing()?await fetchResult(session):null
  if(!row)return null
  if(!validGenome(snapshot(row.answers,row.edition)))throw Error('Invalid projection')
  // One code for each result, however often it is asked for.
  const existing=kind==='compare'?(await codesOf(session))[0]:undefined
  if(existing)return existing
  const cleared=await db.from('d8_share_links').delete().eq('session_id',session).lte('expires_at',new Date().toISOString())
  if(cleared.error)throw Error('Share failed')
  const {count,error:counting}=await db.from('d8_share_links').select('id',{count:'exact',head:true}).eq('session_id',session)
  if(counting)throw Error('Share failed')
  if((count??0)>=MAX_LINKS)return 'full'
  const id=randomUUID(), token=kind==='compare'?codeOf(id):tokenOf(id)
  if(!token)throw Error('Share failed')
  const {data,error}=await db.from('d8_share_links').insert({id,session_id:session,token_hash:hash(token),kind,name,for_posts:posts,expires_at:expiresAt}).select(columns).single()
  if(error)throw Error('Share failed')
  const made=show(data as Row)[0]
  if(kind!=='compare')return made
  // Two tabs can ask at the same moment. The first code stands, and the other is taken back before anyone sees it.
  const kept=(await codesOf(session))[0]??made
  if(kept.id!==made.id)await db.from('d8_share_links').delete().eq('session_id',session).eq('id',made.id)
  return kept
}
/** The live codes for a result, first made first. There should be one. */
async function codesOf(session:string){
  const links=await listLinks(session)??[]
  return links.filter(x=>x.code).sort((a,b)=>a.createdAt!.localeCompare(b.createdAt!)||a.id.localeCompare(b.id))
}
/** What a change to one link reaches. Codes for a result change together, so none can be left working out of sight. */
async function reach(session:string,id:string){
  const codes=(await codesOf(session)).map(x=>x.id)
  return codes.includes(id)?codes:[id]
}
/** Both return false when the result is not theirs or the link is already gone. */
export async function changeEnd(session:string,id:string,expiresAt:string|null){
  if(!sharing()||!await fetchResult(session))return false
  const {data,error}=await db.from('d8_share_links').update({expires_at:expiresAt}).eq('session_id',session).in('id',await reach(session,id)).or(live()).select('id')
  if(error)throw Error('Change failed')
  return !!data?.length
}
export async function revokeLink(session:string,id:string){
  if(!sharing()||!await fetchResult(session))return false
  const {data,error}=await db.from('d8_share_links').delete().eq('session_id',session).in('id',await reach(session,id)).select('id')
  if(error)throw Error('Revocation failed')
  return !!data?.length
}

/** The result behind a live link, for anyone who holds it. It names no account, and never says which result it is. */
export async function openLink(token:string){
  if(!sharing()||!tokenPattern.test(token)&&!codePattern.test(token))return null
  const {data,error}=await db.from('d8_share_links').select('kind,name,d8_results(version,answers,scores,created_at)')
    .eq('token_hash',hash(token)).or(live()).maybeSingle()
  if(error)throw Error('Share unavailable')
  const stored=data?.d8_results as unknown as {version:string;answers:Record<string,never>;scores:Record<string,unknown>;created_at:string}|null
  if(!data||!stored)return null
  const {answers,edition}=openStored(stored)
  return {kind:data.kind as LinkKind,name:data.name as string|null,version:stored.version,edition,answers,scores:stored.scores,createdAt:stored.created_at}
}
/** The positions behind any of these links, for the friends who saved them. */
export async function positionsBehind(hashes:string[]){
  const found=new Map<string,Genome>()
  const {data,error}=await db.from('d8_share_links').select('token_hash,d8_results(answers)').in('token_hash',hashes).or(live())
  if(error)throw error
  for(const row of data??[]){
    const stored=row.d8_results as unknown as {answers:Record<string,never>}|null
    if(!stored)continue
    const {answers,edition}=openStored(stored)
    found.set(row.token_hash,snapshot(answers,edition))
  }
  return found
}
/** Whose result a live link opens, so that nobody saves their own link as a friend. */
export async function sessionBehind(token_hash:string){
  const {data,error}=await db.from('d8_share_links').select('session_id').eq('token_hash',token_hash).or(live()).maybeSingle()
  if(error)throw error
  return data?.session_id as string|undefined
}
