import {listLinks,createLink,changeEnd,revokeLink} from '@/lib/d8/links'
import {manageInvite} from '@/lib/d8/invites'
import {EARLIER,endAfter,isLinkKind,linkName,linkPath,type ShareLink} from '@/lib/d8/link-model'
import {privateResultId} from '@/lib/results/access-policy'
import {reply,failure} from '@/lib/d8/server'
export const dynamic='force-dynamic'
type Context={params:{sessionId:string}}
const gone=()=>failure('This link is no longer available.',404)

// A comparison link made before links could be listed. It keeps the end date it was made with.
async function earlier(id:string):Promise<ShareLink[]>{
  const status=await manageInvite(id,'status')
  if(!status?.expiresAt)return []
  const link='recoverable' in status&&status.recoverable?await manageInvite(id,'recover'):null
  const token=link&&'token' in link&&link.token||''
  return [{id:EARLIER,kind:'compare',code:null,name:null,posts:false,expiresAt:status.expiresAt,createdAt:null,token,path:token?linkPath('compare',token):''}]
}
export async function GET(_req:Request,{params}:Context){
  try{
    const links=await listLinks(params.sessionId)
    return links?reply({links:[...links,...await earlier(params.sessionId)]}):failure('Unavailable',404)
  }catch{return failure('Try again later',503)}
}
async function write(req:Request,{params}:Context,run:(id:string,body:Record<string,unknown>)=>Promise<Response>){
  if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-d8-action')!=='links')return failure('Request denied',403)
  const body=await req.json().catch(()=>null)
  if(!body||typeof body!=='object')return failure('Invalid request',400)
  try{return await run(params.sessionId,body)}catch{return failure('Try again later',503)}
}
export function POST(req:Request,c:Context){return write(req,c,async(id,body)=>{
  const name=linkName(body.name), expiresAt=endAfter(body.days??null)
  if(!isLinkKind(body.kind)||expiresAt===undefined)return failure('Invalid request',400)
  if(name===undefined)return failure('Use a name of up to 48 plain characters.',400)
  const link=await createLink(id,{kind:body.kind,name,expiresAt})
  return link==='full'?failure('You have 20 links to this result. Revoke one first.',409):link?reply({link}):failure('Unavailable',404)
})}
export function PATCH(req:Request,c:Context){return write(req,c,async(id,body)=>{
  const expiresAt=endAfter(body.days)
  if(!privateResultId.test(String(body.id))||expiresAt===undefined)return failure('Invalid request',400)
  return await changeEnd(id,String(body.id),expiresAt)?reply({expiresAt}):gone()
})}
export function DELETE(req:Request,c:Context){return write(req,c,async(id,body)=>{
  if(body.id===EARLIER)return await manageInvite(id,'revoke')?reply({ok:true}):gone()
  if(!privateResultId.test(String(body.id)))return failure('Invalid request',400)
  return await revokeLink(id,String(body.id))?reply({ok:true}):gone()
})}
