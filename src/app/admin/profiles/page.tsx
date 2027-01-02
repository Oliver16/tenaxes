import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { ProfileList } from '@/components/admin/matching/ProfileList'

export const dynamic = 'force-dynamic'

export default async function Page() {
  if ((await requireAdmin()).response) notFound()
  return <ProfileList />
}
