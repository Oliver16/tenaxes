import type { Metadata } from 'next'
import { BANDS } from '@/lib/d8/bands'
import Landing from './Landing'
import { currentLanding } from './landing-edition'

const title = 'Polyaxis: map your belief genome'
const description = `A political assessment that reads ${BANDS} separate beliefs and draws each one, then shows you your tensions, your matches and where you differ from someone else.`

export const metadata: Metadata = { title, description, openGraph: { title, description, type: 'website' } }

export default function Page() {
  return <Landing {...currentLanding()} />
}
