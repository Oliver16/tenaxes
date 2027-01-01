import { permanentRedirect } from 'next/navigation'
import { BANDS } from '@/lib/d8/bands'
import { catalogFor } from '@/lib/d8/catalogs'
import { editionOf, newest } from '@/lib/d8/edition'
import { page } from '@/lib/seo'
import Cases2 from './cases-2'
import Cases3 from './cases-3'

// The page describes the edition people get now, so a new edition's text appears when that edition is released.
const views: Record<typeof newest, typeof Cases2> = { 'cases-1': Cases2, 'cases-2': Cases2, 'cases-3': Cases3 }

const profiles = Object.keys(catalogFor(newest).names).length

export const metadata = page('/methodology', 'How our political test works: scoring and matching | Polyaxis',
  `How Polyaxis turns your answers into ${BANDS} positions and matches them with ${profiles} ideologies and traditions: the equations, cutoffs, a worked example and known limits.`)

export const dynamic = 'force-dynamic'

export default async function MethodologyPage({ searchParams }: { searchParams?: { version?: string } }) {
  if (searchParams?.version) permanentRedirect('/methodology')
  const View = views[newest]
  return <View label={editionOf(newest).label} />
}
