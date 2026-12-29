import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { editorState } from '@/lib/v3/bank-server'
import { activeBank } from '@/lib/v3/bank'
import Rc3Survey from '@/app/survey/v3-next/Rc3Survey'
export const dynamic = 'force-dynamic'
export default async function Preview() {
  if ((await requireAdmin()).response) notFound()
  const { draft } = await editorState()
  if (!draft) notFound()
  return (
    <>
      <div className="bg-amber-100 text-center p-3">
        Draft preview · {draft.name} · Responses are temporary
      </div>
      <Rc3Survey preview={activeBank(draft.content, draft.edition)} />
    </>
  )
}
