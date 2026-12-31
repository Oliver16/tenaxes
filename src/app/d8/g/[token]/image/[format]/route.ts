import {readInvite} from '@/lib/d8/invites'
import {renderGenome} from '@/lib/d8/card'
import {isShareFormat} from '@/lib/sharing/model'
export const dynamic='force-dynamic'
export async function GET(_req:Request,{params}:{params:{token:string;format:string}}){
  const g=await readInvite(params.token)
  if(!g||!isShareFormat(params.format))return new Response(null,{status:404})
  return renderGenome(g,params.format)
}
