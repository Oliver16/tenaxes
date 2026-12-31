import Survey from '../Survey'
import Link from 'next/link'
import { hasPotentialDraft } from '@/lib/d8/storage'

export default async function D8SurveyPage() {
  const showFirstQuestion = !(await hasPotentialDraft())
  return <><Survey showFirstQuestion={showFirstQuestion} /><div className="mx-auto max-w-4xl px-5 py-4"><Link className="underline" href="/d8/history">My genomes and saved drafts</Link></div></>
}
