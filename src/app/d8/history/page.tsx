import D8Account from '@/components/D8Account'

export default function D8History({ searchParams }: { searchParams: { deleted?: string } }) {
  return (
    <main className="paper min-h-screen px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <h1>Version history</h1>
        <D8Account initialNotice={searchParams.deleted === 'result' ? 'Result deleted.' : undefined} />
      </div>
    </main>
  )
}
