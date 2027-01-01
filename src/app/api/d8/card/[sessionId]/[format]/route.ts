import {fetchResult} from '@/lib/d8/storage'
import {enabled} from '@/lib/d8/server'
import {snapshot} from '@/lib/d8/genome'
import {renderGenome} from '@/lib/d8/card'
import {isShareFormat} from '@/lib/sharing/model'
export const dynamic='force-dynamic'
export async function GET(_req:Request,{params}:{params:{sessionId:string;format:string}}){
  if(!enabled()||!isShareFormat(params.format))return new Response(null,{status:404})
  const r=await fetchResult(params.sessionId)
  if(!r)return new Response(null,{status:404})
  return renderGenome(snapshot(r.answers,r.edition),params.format)
}
