import {notFound} from 'next/navigation'
import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {table} from '@/lib/v3/reports'
import {RC3_REVISION,RC3_PRIORITY_WORDING,rc3Bank,rc3PrioritySchedule} from '@/lib/v3/rc3-profile'
import {parseSubmission} from '@/lib/v3/submission'
export const dynamic='force-dynamic'
export default async function SurveyAnalytics(){
  if((await requireAdmin()).response)notFound()
  const items=new Map<string,{question:string;seen:number;skip:number;unsure:number}>()
  function record(key:string,question:string,v:unknown){
    const row=items.get(key)??{question,seen:0,skip:0,unsure:0}
    row.seen++
    if(v==='skip')row.skip++
    if(v===null)row.unsure++
    items.set(key,row)
  }
  // Exclude the anonymous production smoke test, never a respondent.
  const smokeTest='25acedf7-ef4a-4b49-8774-5bebf849c6b4'
  let reports=0
  for(let offset=0;;offset+=200){
    const {data,error}=await supabaseAdmin.from(table).select('payload').neq('id',smokeTest).eq('revision',RC3_REVISION).eq('wording',RC3_PRIORITY_WORDING).order('created_at').order('id').range(offset,offset+199)
    if(error)throw Error('Unable to load V3 statistics')
    for(const row of data){
      const d=parseSubmission(row.payload)
      if(!d)continue
      reports++
      for(const q of rc3Bank.items)record(q.displayFamily+' · '+q.slot,q.question,d.ordinary[q.slot])
      for(const p of rc3PrioritySchedule(d.seed))record(p.source+' · '+p.kind,p.stem,d.priority[p.id])
    }
    if(data.length<200)break
  }
  const rate=(r:{seen:number;skip:number;unsure:number})=>(r.skip+r.unsure)/r.seen
  return <main className="mx-auto max-w-5xl p-6">
    <Link href="/admin" className="underline">Earlier survey analytics</Link>
    <h1 className="mt-5 text-3xl">V3 · {reports} saved reports</h1>
    <p className="my-4 text-sm">All time · {RC3_REVISION} · {RC3_PRIORITY_WORDING}. Sorted by the share skipped or marked unsure among reports shown each prompt. Neutral and equal priority remain answered.</p>
    <div className="overflow-auto"><table className="w-full text-left text-sm"><thead><tr>{['Prompt','Shown','Skipped','Unsure','Combined'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead>
    <tbody>{Array.from(items).sort(([,a],[,b])=>rate(b)-rate(a)).map(([id,r])=><tr key={id} className="border-t"><td className="p-2"><strong>{id}</strong> {r.question}</td><td>{r.seen}</td><td>{r.skip}</td><td>{r.unsure}</td><td>{(100*rate(r)).toFixed(1)}%</td></tr>)}</tbody></table></div>
  </main>
}
