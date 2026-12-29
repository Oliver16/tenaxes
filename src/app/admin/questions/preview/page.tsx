import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { editorState } from '@/lib/v3/bank-server'
import { activeBank, coverageWarnings } from '@/lib/v3/bank'
import Rc3Survey from '@/app/survey/v3-next/Rc3Survey'
export const dynamic = 'force-dynamic'
export default async function Preview() {
  if ((await requireAdmin()).response) notFound()
  const { draft } = await editorState()
  if (!draft) notFound()
  const problems = coverageWarnings(draft.content)
  if (problems.length)
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-2xl">Resolve coverage before previewing</h1>
        <ul className="my-4 list-disc">
          {problems.map((problem, i) => (
            <li key={i}>{problem}</li>
          ))}
        </ul>
        <p>Return to the editor to correct the draft. The published survey is unchanged.</p>
      </main>
    )
  return (
    <>
      <div className="bg-amber-100 text-center p-3">
        Draft preview · {draft.name} · Responses are temporary
      </div>
      <Rc3Survey preview={activeBank(draft.content, draft.edition)} />
    </>
  )
}
