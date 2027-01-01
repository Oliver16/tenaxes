import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { DraftList } from '@/components/admin/matching/DraftList'

export const dynamic = 'force-dynamic'

export default async function Page() {
  if ((await requireAdmin()).response) notFound()
  return <DraftList />
}
