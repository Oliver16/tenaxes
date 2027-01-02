import DeepDive from '../../../DeepDive'

export const metadata = { title: 'Deep Dive | Polyaxis' }

export default function DeepDivePage({ params }: { params: { sessionId: string } }) {
  return <DeepDive sessionId={params.sessionId} />
}
