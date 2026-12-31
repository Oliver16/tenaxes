import {readInvite} from '@/lib/d8/invites'
import {reply,failure} from '@/lib/d8/server'
export const dynamic='force-dynamic'
export async function GET(_req:Request,{params}:{params:{token:string}}){
  try{
    const g=await readInvite(params.token)
    return g?reply(g):failure('Unavailable',404)
  }catch{return failure('Try again later',503)}
}
