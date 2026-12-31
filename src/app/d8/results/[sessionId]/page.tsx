import GenomeResults from '../../GenomeResults'
import D8Account from '@/components/D8Account'

export default function D8ResultsPage({ params }: { params: { sessionId: string } }) {
  return <><GenomeResults sessionId={params.sessionId} /><D8Account sessionId={params.sessionId}/></>
}
