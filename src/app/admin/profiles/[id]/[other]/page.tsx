import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { isProfile } from '@/lib/admin/matching-map'
import { PairPage } from '@/components/admin/matching/PairPage'

export const dynamic = 'force-dynamic'

export default async function Page({ params }: { params: { id: string; other: string } }) {
  if ((await requireAdmin()).response) notFound()
  const [a, b] = [params.id, params.other].map(decodeURIComponent)
  if (!isProfile(a) || !isProfile(b) || a === b) notFound()
  return <PairPage a={a} b={b} />
}
