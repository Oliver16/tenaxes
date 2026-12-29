import {loadBank} from '@/lib/v3/bank-server'
import {original} from '@/lib/v3/bank'
import {notFound} from 'next/navigation'
import Link from 'next/link'
import Rc3Results from '@/components/results/Rc3Results'
import sample from '@/lib/v3/rc3-example.json'
import fixture from '@/lib/v3/rc3-sample-priorities-v2.json'
import {type OrdinaryResponses,type PriorityAnswer,RC3_REVISION,RC3_PRIORITY_WORDING} from '@/lib/v3/rc3-profile'
import {loadReport} from '@/lib/v3/reports'
import {parseSubmission} from '@/lib/v3/submission'
export const dynamic='force-dynamic'
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer' as const}
export default async function Report({params,searchParams}:{params:{id:string};searchParams:{tab?:string}}){
  const example=params.id==='sample'
  const saved=example?null:await loadReport(params.id)
  if(!example&&!saved)notFound()
  const bank=example?original:await loadBank(saved?.bank_edition)
  if(!bank)notFound()
  const data=example?{seed:fixture.respondent,ordinary:sample as OrdinaryResponses,priority:Object.fromEntries(Object.entries(fixture.responses).map(([id,v])=>[id,v.answer as PriorityAnswer]))}:parseSubmission(saved?.payload,bank)
  if(!data||(!example&&(saved?.revision!==RC3_REVISION||saved?.wording!==RC3_PRIORITY_WORDING)))notFound()
  return <main className="paper results-paper min-h-screen px-4 py-8"><div className="mx-auto max-w-6xl">
    <Rc3Results bank={bank} savedProfile={saved?.snapshot?.profile} answers={data.ordinary} priority={data.priority} seed={data.seed} sample={example?data.seed:undefined} initialTab={searchParams.tab==='practice'?'practice':searchParams.tab==='people'?'people':searchParams.tab==='priorities'?'priorities':'overview'}/>
    <div className="mt-5 flex gap-6 text-sm underline"><Link href="/survey">{example?'Take the survey':'Take again'}</Link><Link href="/reports">My results</Link>{!example&&<span>Survey edition {bank.edition}</span>}</div>
  </div></main>
}
