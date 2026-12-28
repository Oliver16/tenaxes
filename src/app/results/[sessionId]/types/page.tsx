import ProfilePreview from '@/components/results/ProfilePreview'
import { notFound } from 'next/navigation'
import { loadResultAnalysis } from '@/lib/results/load-result-analysis'
import { computeConsistency } from '@/lib/results/consistency'
import { FlavorBarChart, FlavorList } from '@/components/charts/FlavorCharts'

export default async function TypesPage({
  params, searchParams
}: {
  searchParams: {mode?:string; example?:string}
  params: { sessionId: string }
}) {
  const analysis = await loadResultAnalysis(params.sessionId)
  if (!analysis) notFound()

  const preview = analysis.bankVersion?.startsWith('v2')
  const saved=analysis.result.top_flavors as unknown as typeof analysis.topFlavors|null
  if(preview && (searchParams.mode!=='original'||!saved?.length||saved[0].model==='polyaxis-120-v1'))return <ProfilePreview analysis={analysis} example={searchParams.example}/>
  const {

    conceptualScores,
    appliedScores,
    conceptualCoverage,
    appliedCoverage
  } = analysis
  const topFlavors=preview&&saved?saved:analysis.topFlavors
  const top = topFlavors[0] ?? null
  const consistency = computeConsistency(conceptualScores, appliedScores, {
    conceptualCoverage,
    appliedCoverage
  })

  return (
    <>
      <div>
        {preview && <a className="block text-violet-700 mb-4" href="?mode=expanded">&larr; Current matches</a>}
        <h1 className="text-2xl font-bold text-gray-800">Your political types</h1>
        <p className="text-gray-500 text-sm mt-1">
          {top && !top.model ? "Saved scores from the earlier matcher." : "Fit reflects the listed traits only. Narrow types describe one part of your politics. Scores are not probabilities."}
        </p>
      </div>

      <a className="underline" href="/methodology#archetypes">See all definitions and scoring rules</a>
      {top ? (
        <>
          <section className="bg-white rounded-xl shadow-lg p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              {top.close ? 'Closest fits within five points' : 'Closest fit'}
            </p>
            {topFlavors.filter(m=>m===top || m.close).map(m=>(
              <a key={m.flavor_id} href={'/archetypes/'+m.flavor_id+'?sessionId='+encodeURIComponent(params.sessionId)}
                className="block py-4 border-b last:border-0 hover:text-violet-700">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <h2 className="text-xl font-bold">{m.name} &rarr;</h2>
                  <strong className="text-violet-700 tabular-nums">{Math.round(m.affinity*100)}/100 &middot; {m.match_strength}</strong>
                </div>
                <p className="text-gray-600 mt-1">{m.description}</p>
                {m.dimensions && <p className="text-sm mt-1 text-gray-500">{m.dimensions} dimensions compared</p>}
              </a>
            ))}

            {consistency && top.model && consistency.conceptualFlavors[0] && consistency.appliedFlavors[0] && !consistency.conceptualFlavors[0].close && !consistency.appliedFlavors[0].close && (
              <p className="text-sm text-gray-500 mt-3">
                Matched from principles alone: <span className="font-medium text-gray-700">
                  {consistency.conceptualFlavors[0]?.name ?? '—'}</span>.
                From practical choices alone: <span className="font-medium text-gray-700">
                  {consistency.appliedFlavors[0]?.name ?? '—'}</span>.
                {consistency.sameTopArchetype
                  ? ' The two registers agree.'
                  : ' The two registers differ — see Ideals vs. practice.'}
              </p>
            )}
          </section>

          <section className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-lg font-bold text-gray-800 mb-3">Match strength</h2>
            <FlavorBarChart flavors={topFlavors} />
          </section>

          <section className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-lg font-bold text-gray-800 mb-3">Detailed profiles</h2>
            <FlavorList flavors={topFlavors} sessionId={params.sessionId} />
          </section>
        </>
      ) : (
        <section className="bg-white rounded-xl shadow-lg p-6">
          <p className="text-gray-500 text-sm">No clear match. Your answers may be mixed or too sparse to establish the defining traits.</p>
        </section>
      )}
    </>
  )
}
