import GenomeResults from '../../GenomeResults'

export default function D8ResultsPage({ params }: { params: { sessionId: string } }) {
  return <GenomeResults sessionId={params.sessionId} key={params.sessionId} />
}
