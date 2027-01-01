import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { QuestionLibrary } from '@/components/admin/matching/QuestionLibrary'

export const dynamic = 'force-dynamic'

export default async function Page() {
  if ((await requireAdmin()).response) notFound()
  return <QuestionLibrary />
}
