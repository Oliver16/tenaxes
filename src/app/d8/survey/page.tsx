import Survey from '../Survey'
import Link from 'next/link'

export default function D8SurveyPage() {
  return <><Survey /><nav aria-label="Survey history" className="mx-auto max-w-4xl px-5 py-4"><Link className="inline-flex min-h-[44px] items-center underline" href="/d8/history">My genomes and saved drafts</Link></nav></>
}
