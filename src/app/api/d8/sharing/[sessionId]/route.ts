import {manageInvite,postLink,type InviteAction} from '@/lib/d8/invites'
import {reply,failure} from '@/lib/d8/server'
export const dynamic='force-dynamic'
type Context={params:{sessionId:string}}
async function handle(req:Request,{params}:Context,action:InviteAction){
  if(action!=='status'&&(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-d8-consent')!==action))
    return failure('Confirmation required',403)
  try{
    const result=await manageInvite(params.sessionId,action)
    return result?reply(result):failure('Unavailable',404)
  }catch{return failure('Try again later',503)}
}
// A post's link names the matches the person chose, so it is asked for on its own.
async function post(req:Request,{params}:Context){
  if(req.headers.get('origin')!==new URL(req.url).origin)return failure('Confirmation required',403)
  try{
    const body=await req.json().catch(()=>null)
    if(!Array.isArray(body?.picks)||// A page opened before posts carried the full results could have asked for less. Never give more than was chosen.
      body.confirmed===true&&body.kind!=='results')return failure('Invalid request',400)
    const result=await postLink(params.sessionId,body.picks,body.confirmed===true)
    if(!result)return failure('Unavailable',404)
    if('confirm' in result)return reply({confirm:true},409)
    return 'full' in result?failure('You have 20 links to this result. Revoke one first.',409):reply(result)
  }catch{return failure('Try again later',503)}
}
export function POST(req:Request,c:Context){if(req.headers.get('x-d8-consent')==='post')return post(req,c)
  return handle(req,c,req.headers.get('x-d8-consent')==='recover'?'recover':'create')}
export function DELETE(req:Request,c:Context){return handle(req,c,'revoke')}
export function GET(req:Request,c:Context){return handle(req,c,'status')}
