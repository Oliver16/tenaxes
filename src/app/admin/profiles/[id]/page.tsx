import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { isProfile } from '@/lib/admin/matching-map'
import { ProfilePage } from '@/components/admin/matching/ProfilePage'

export const dynamic = 'force-dynamic'

export default async function Page({ params }: { params: { id: string } }) {
  if ((await requireAdmin()).response) notFound()
  const id = decodeURIComponent(params.id)
  if (!isProfile(id)) notFound()
  return <ProfilePage id={id} />
}
