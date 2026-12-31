import {readInvite} from '@/lib/d8/invites'
import {renderGenome} from '@/lib/d8/card'
import {isShareFormat} from '@/lib/sharing/model'
export const dynamic='force-dynamic'
const cacheHeaders={
  'Cache-Control':'private, no-store, max-age=0',
  'CDN-Cache-Control':'no-store',
  'Vercel-CDN-Cache-Control':'no-store',
}
export async function GET(_req:Request,{params}:{params:{token:string;format:string}}){
  if(!isShareFormat(params.format))return new Response(null,{status:404,headers:cacheHeaders})
  const g=await readInvite(params.token)
  if(!g)return new Response(null,{status:404,headers:cacheHeaders})
  const response=renderGenome(g,params.format)
  for(const [key,value] of Object.entries(cacheHeaders))response.headers.set(key,value)
  return response
}
