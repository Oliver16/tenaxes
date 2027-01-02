import {openLink} from '@/lib/d8/links'
import {reply,failure} from '@/lib/d8/server'
export const dynamic='force-dynamic'
/** A read-only copy of a result, for whoever holds its link. A comparison link opens positions alone, so not here. */
export async function GET(_req:Request,{params}:{params:{token:string}}){
  try{
    const link=await openLink(params.token)
    if(link?.kind!=='results')return failure('Unavailable',404)
    const {edition,answers,scores}=link
    return reply({edition,answers,scores})
  }catch{return failure('Try again later',503)}
}
