import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { asked } from '@/lib/admin/matching-map'
import { QuestionPage } from '@/components/admin/matching/QuestionPage'

export const dynamic = 'force-dynamic'

export default async function Page({ params }: { params: { slot: string[] } }) {
  if ((await requireAdmin()).response) notFound()
  const slot = params.slot.map(decodeURIComponent).join('/')
  if (!asked(slot)) notFound()
  return <QuestionPage slot={slot} />
}
