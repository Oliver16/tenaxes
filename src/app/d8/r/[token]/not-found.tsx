import Link from 'next/link'
export default function NotFound(){
  return <main className="mx-auto max-w-3xl p-6"><h1 className="text-3xl font-semibold my-6">These results are no longer shared</h1>
    <p className="mb-5">The link may have ended, or its owner may have revoked it. Ask them for a new one.</p>
    <Link className="underline" href="/d8/survey">Take the survey yourself</Link>
  </main>
}
