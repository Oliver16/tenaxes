import {loadBank} from '@/lib/v3/bank-server'
import {NextRequest,NextResponse} from 'next/server'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {table,owner} from '@/lib/v3/reports'
import {parseSubmission} from '@/lib/v3/submission'
import {interpretRc3,rc3PriorityReport,rc3Alignment} from '@/lib/v3/rc3-profile'
export async function POST(req:NextRequest){
  if(req.headers.get('origin')!==req.nextUrl.origin||!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403})
  const body=await req.text()
  if(body.length>48000)return new Response(null,{status:413})
  let input
  try{input=JSON.parse(body)}catch{return new Response(null,{status:400})}
  const bank=await loadBank(input?.bankEdition??1)
  const payload=bank&&parseSubmission(input,bank)
  if(!bank||!payload)return new Response(null,{status:422})
  const who=await owner(true)
  if(!who)return new Response(null,{status:401})
  const {ordinary,priority,seed,revision,priorityWording:wording}=payload
  const profile=interpretRc3(ordinary,bank)
  const snapshot={profile,alignment:rc3Alignment(profile,ordinary,bank),choices:rc3PriorityReport(seed,priority,profile,bank)}
  const {data,error}=await supabaseAdmin.from(table).insert({...who,bank_edition:bank.edition,revision,wording,payload,snapshot}).select('id').single()
  if(error)return new Response(null,{status:503})
  return NextResponse.json({id:data.id},{status:201,headers:{'Cache-Control':'no-store'}})
}
