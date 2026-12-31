import Link from 'next/link'
export default function Missing() {
  return <main className="paper min-h-[65vh] px-6 py-24">
    <div className="mx-auto max-w-xl text-slate-900">
      <p className="font-bold text-violet-800">Polyaxis · 404</p>
      <h1 className="my-5 text-4xl font-semibold tracking-tight">We couldn’t find that page</h1>
      <p>The address may have changed. For a private result, use the browser or account that saved it.</p>
      <div className="mt-8 flex flex-wrap gap-6 font-semibold text-violet-800 underline">
        <Link href="/d8/history">Find my results</Link><Link href="/">Back to Polyaxis</Link>
      </div>
    </div>
  </main>
}
