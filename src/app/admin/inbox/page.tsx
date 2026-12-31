import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { AdminHeading } from '@/components/admin/AdminHeading'

export const dynamic='force-dynamic'
export default async function Inbox({searchParams}:{searchParams:{page?:string}}){
  if((await requireAdmin()).response) notFound()
  const page = Math.max(1,Number.parseInt(searchParams.page||'1',10)||1)
  const {data,error}=await supabaseAdmin.from('support_inbox').select('id,created_at,email,message').order('created_at',{ascending:false}).range((page-1)*25,page*25)
  return <main className="paper min-h-screen p-6"><div className="mx-auto max-w-4xl space-y-6">
    <AdminHeading active="Inbox"/>
    {error ? <p>Unable to load messages.</p> : !data?.length && <p>No messages.</p>}
    {data?.slice(0,25).map(row=><article className="break-words rounded-xl bg-white p-6" key={row.id}>
      <p>{new Date(row.created_at).toUTCString()}</p>
      <a href={'mailto:'+encodeURIComponent(row.email)} className="underline">{row.email}</a>
      <p className="mt-4 whitespace-pre-wrap">{row.message}</p>
    </article>)}
    <nav className="flex gap-6 underline">{page>1&&<a href={'?page='+(page-1)}>Newer</a>}{data?.length===26&&<a href={'?page='+(page+1)}>Older</a>}</nav>
  </div></main>
}
