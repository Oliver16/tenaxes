import type { Metadata } from 'next'
import Landing from './d8/Landing'

const title = 'Polyaxis: map your belief genome'
const description = 'A political assessment that reads 412 separate beliefs and draws each one, then shows you your tensions, your matches and where you differ from someone else.'

export const metadata: Metadata = { title, description, alternates: { canonical: 'https://polyaxis.org/' }, openGraph: { title, description, type: 'website', images:[{url:'/social-preview',width:1200,height:630}] } }

export default function Page() {
  return <Landing />
}
