import { createHmac } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { z } from 'zod'

const schema = z.object({email:z.string().trim().email().max(254),message:z.string().trim().min(5).max(3000)})
export async function POST(req:Request) {
  const origin = new URL(req.url).origin
  if(req.headers.get('origin') !== origin || !req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return new Response(null,{status:403})
  const reply = (status:string) => Response.redirect(origin+'/contact?status='+status,303)
  if(Number(req.headers.get('content-length')) > 40000) return reply('invalid')
  try {
    const data = await req.formData()
    const parsed = schema.safeParse(Object.fromEntries(data))
    if(!parsed.success || data.get('website')) return reply('invalid')
    const source = req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || 'local'
    const throttle = createHmac('sha256',process.env.D8_SCORER_SECRET!).update('support:'+source+':'+Math.floor(Date.now()/60000)).digest('hex')
    const {error} = await supabaseAdmin.from('support_inbox').insert({...parsed.data,throttle})
    return reply(!error?'sent':error.code==='23505'?'wait':'error')
  } catch { return reply('error') }
}
