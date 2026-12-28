import SignaturePreview from '@/components/SignaturePreview'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AIAnalysisClient } from '@/components/results/ai/AIAnalysisClient'
import { loadAIAnalysisContext } from '@/lib/ai-analysis/load-ai-analysis-context'
import { loadResultAnalysis } from '@/lib/results/load-result-analysis'
import { isSampleSession } from '@/lib/results/sample-result'
import type { AIQuestionDisplayEvidence } from '@/lib/ai-analysis/types'
import { contextMaxChars } from '@/lib/ai-analysis/config'

export const dynamic = 'force-dynamic'

export default async function AIAnalysisPage({
  params
}: {
  params: { sessionId: string }
}) {
  const sample = isSampleSession(params.sessionId)

  const result = await loadResultAnalysis(params.sessionId)
  if (!result) notFound()

  const signature = <div className="profile-lead grid items-center gap-5 p-6 md:grid-cols-[1fr_320px]">
    <div>
      <p className="font-mono text-xs uppercase tracking-widest text-cyan-200">{sample ? 'Illustrative report' : 'Original evaluation'}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-white">Deeper analysis</h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">{sample
        ? 'This hand-written example uses the fictional profile’s answers. No AI request was made.'
        : 'Explore where your answers reinforce each other and where the situation changes your judgment. Select a point to inspect the original score.'}</p>
    </div>
    <SignaturePreview axes={[...result.coreAxes,...result.facets]} session={params.sessionId}/>
  </div>
  if (sample) {
    const support = (ids:number[]) => <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-cyan-200">Compare supporting answers</summary>
      {ids.map(id=>{
        const value=result.responses[id]
        return <p key={id} className="mt-3 border-t border-slate-700 pt-3">
          {result.questions.find(q=>q.id===id)?.text.split(' In other words')[0]}
          <strong className="mt-1 block text-cyan-200">Q{id} · {typeof value==='number'?['Strongly disagree','Disagree','Neutral','Agree','Strongly agree'][value+2]:'Unsure'}</strong>
        </p>
      })}
    </details>
    return <div className="analysis-panel analysis-report space-y-6">
      {signature}
      <article className="analysis-light border p-6 md:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-cyan-200">Sample interpretation</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight text-white md:text-4xl">You set a high bar for restricting freedom.</h2>
        <p className="mt-4 max-w-3xl leading-relaxed text-slate-300">You want specific evidence before the state intervenes. Even after someone causes harm, you put more weight on repairing it than on punishment for its own sake.</p>
      </article>
      <section className="border border-slate-700 bg-white p-5">
        <h3 className="font-bold">How your answers fit together</h3>
        <div className="analysis-finding">
          <h4 className="font-semibold text-teal-800">Privacy holds up under pressure</h4>
          <p className="mt-2 text-sm leading-relaxed">You reject broad surveillance powers and want police to obtain a warrant for phone location records. You also resist blanket bag checks at large events.</p>
          {support([33,39,38])}
        </div>
        <div className="analysis-finding tradeoff">
          <h4 className="font-semibold text-amber-200">Where does prevention become justified?</h4>
          <p className="mt-2 text-sm leading-relaxed">You want evidence specific to the individual, yet you hesitate to allow a limited quarantine even with a confirmed lethal infection. That suggests evidence alone may be insufficient for you.</p>
          {support([32,36])}
        </div>
      </section>
      <details className="rounded-xl border border-slate-700 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-violet-200">A follow-up question</summary>
        <p className="mt-3">Would an independent medical review and a fixed end date change your view on quarantine? Which safeguard matters most?</p>
        <Link href="/results/sample/axes/C3" className="mt-4 inline-block text-cyan-200">Explore Liberty &amp; Public Order →</Link>
      </details>
    </div>
  }

  const enabled = process.env.AI_ANALYSIS_ENABLED === 'true'
  let evidence: AIQuestionDisplayEvidence[] = []

  // Evidence is display-only and intentionally excludes user context, provider
  // payloads, and the wider deterministic signal bundle. If server analytics
  // configuration is unavailable, the report still renders with ID links.
  if (enabled) {
    try {
      evidence = ((await loadAIAnalysisContext(params.sessionId))?.evidence ?? []).map(item => ({
        question_id: item.question_id,
        display_order: item.display_order,
        text: item.text,
        response_label: item.response_label,
        primary_axis_id: item.primary_axis_id,
        primary_axis_name: item.primary_axis_name,
        contribution_direction: item.contribution_direction,
        policy_domain: item.policy_domain
      }))
    } catch {
      evidence = []
    }
  }

  return (
    <div className="analysis-panel space-y-6">{signature}
    <AIAnalysisClient
      sessionId={params.sessionId}
      enabled={enabled}
      evidence={evidence}
      contextMaxLength={contextMaxChars()}
    />
    </div>
  )
}
