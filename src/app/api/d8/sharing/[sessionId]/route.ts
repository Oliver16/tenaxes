import {manageInvite} from '@/lib/d8/invites'
import {reply,failure} from '@/lib/d8/server'
export const dynamic='force-dynamic'
type Context={params:{sessionId:string}}
async function handle(req:Request,{params}:Context,action:'create'|'revoke'|'status'){
  if(action!=='status'&&(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-d8-consent')!==action))
    return failure('Confirmation required',403)
  try{
    const result=await manageInvite(params.sessionId,action)
    return result?reply(result):failure('Unavailable',404)
  }catch{return failure('Try again later',503)}
}
export function POST(req:Request,c:Context){return handle(req,c,'create')}
export function DELETE(req:Request,c:Context){return handle(req,c,'revoke')}
export function GET(req:Request,c:Context){return handle(req,c,'status')}
