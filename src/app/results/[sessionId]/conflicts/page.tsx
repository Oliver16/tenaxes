import { notFound } from 'next/navigation'
import { loadResultAnalysis } from '@/lib/results/load-result-analysis'
import { rankCollisionPairs, buildCollisionPairViewModel } from '@/lib/results/collision-view'
import { ConflictsExplorer } from '@/components/results/ConflictsExplorer'

export default async function ConflictsPage({
  params
}: {
  params: { sessionId: string }
}) {
  const analysis = await loadResultAnalysis(params.sessionId)
  if (!analysis) notFound()

  const { tensionScores, collisionPairs, questions, responses, axes } = analysis

  const ranked = rankCollisionPairs(collisionPairs, tensionScores)
  const pairViewModels = ranked.map(pair =>
    buildCollisionPairViewModel(pair, tensionScores, questions, responses)
  )

  const involvedAxisIds = new Set(ranked.flatMap(p => [p.axis_a, p.axis_b]))
  const axisOptions = axes
    .filter(a => involvedAxisIds.has(a.id))
    .map(a => ({ id: a.id, name: a.name }))

  return pairViewModels.length
    ? <ConflictsExplorer pairs={pairViewModels} axisOptions={axisOptions}/>
    : <p>No scored tradeoffs are available for this evaluation.</p>
}
