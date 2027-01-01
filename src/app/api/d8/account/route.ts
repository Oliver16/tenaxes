import {listRecords,attachGuestDraft,attachGuestResult,discardDraft} from '@/lib/d8/account'
import {deleteResult} from '@/lib/d8/storage'
import {enabled,reply,failure} from '@/lib/d8/server'

export const dynamic='force-dynamic'
export async function GET(){
  if(!enabled())return failure('Unavailable',404)
  try{return reply(await listRecords())}
  catch{return failure('Could not load private results',503)}
}

async function change(req:Request,remove:boolean){
  if(!enabled())return failure('Unavailable',404)
  if(req.headers.get('origin')!==new URL(req.url).origin || req.headers.get('x-d8-action')!==(remove?'delete':'attach'))
    return failure('Request denied',403)
  if(!req.headers.get('content-type')?.startsWith('application/json'))return failure('Expected JSON',415)
  const body=await req.json().catch(()=>null)
  try{
    if(body?.type==='draft'){
      if(!Number.isSafeInteger(body.revision)||body.revision<1)return failure('Invalid draft revision',400)
      if(!remove)return await attachGuestDraft(body.revision,body.account)?reply({ok:true}):failure('Draft changed or the account already has a draft.',409)
      if(body.scope!=='guest'&&body.scope!=='account')return failure('Invalid draft owner',400)
      return await discardDraft(body.scope,body.revision)?reply({ok:true}):failure('Draft changed or is unavailable.',409)
    }
    if(body?.type!=='result'||typeof body.id!=='string')return failure('Invalid request',400)
    const ok=remove?await deleteResult(body.id):await attachGuestResult(body.id,body.account)
    return ok?reply({ok:true}):failure('Record unavailable',404)
  }catch{return failure('Unable to change the record',503)}
}
export function DELETE(req:Request){return change(req,true)}
export function POST(req:Request){return change(req,false)}
