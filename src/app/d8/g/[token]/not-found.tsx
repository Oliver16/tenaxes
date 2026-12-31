import Link from 'next/link'

export default function InviteNotFound(){
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-3xl font-semibold my-6">This comparison link is unavailable</h1>
    <p>The link may have expired, been revoked or been replaced. Ask the person who shared it for a new link.</p>
    <Link href="/d8" className="inline-block mt-5 underline">Back to Polyaxis</Link>
  </main>
}
