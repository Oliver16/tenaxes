import Link from 'next/link'
import {owner,table} from '@/lib/v3/reports'
import {supabaseAdmin} from '@/lib/supabase-admin'
export const dynamic='force-dynamic'
export default async function History(){
  const who=await owner()
  const {data,error}=who?await supabaseAdmin.from(table).select('id,created_at,bank_edition').match(who).order('created_at',{ascending:false}):{data:[],error:null}
  return <main className="paper min-h-screen p-6"><section className="mx-auto max-w-3xl space-y-5 rounded-xl bg-white p-6">
    <h1>Archived results</h1>
    <p>{who?.user_id?'Saved to your account. Guest results are available when signed out in their original browser.':'Guest results are linked to this browser. Sign in to view your account results.'}</p>
    {error?<p>Results could not be loaded. Please retry.</p>:data?.length?data.map(r=><Link key={r.id} className="block border-t py-3 text-violet-800 underline" href={'/reports/'+r.id}>View results · {new Date(r.created_at).toUTCString()} · Survey {r.bank_edition}</Link>):<p>No saved results yet.</p>}
    <Link className="block underline" href="/survey">Start a new survey</Link>
    <Link className="block underline" href="/archive/surveys">Earlier survey versions (sign in required)</Link>
  </section></main>
}
