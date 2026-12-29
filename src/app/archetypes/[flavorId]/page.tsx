import {POLITICAL_PROFILES} from '@/lib/political-families'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { FLAVOR_ARCHETYPES, AXES } from '@/lib/instrument'
import { references } from '@/lib/archetype-sources'
import { MODEL, targetFor, qualifiedScores, scoresById } from '@/lib/flavor-matcher'
import { loadResultAnalysis } from '@/lib/results/load-result-analysis'

export function generateMetadata({params}:{params:{flavorId:string}}) {
  const type = [...POLITICAL_PROFILES,...FLAVOR_ARCHETYPES].find(t=>t.id===params.flavorId)
  return type ? {title:type.name+' | Earlier Polyaxis profiles',description:type.description} : {}
}

export default async function ArchetypePage({ params, searchParams }: {
  params: { flavorId: string }
  searchParams: { sessionId?: string }
}) {
  const type = [...POLITICAL_PROFILES,...FLAVOR_ARCHETYPES].find(t => t.id === params.flavorId)
  if (!type) notFound()
  const id = searchParams.sessionId
  const analysis = id ? await loadResultAnalysis(id) : null
  if (id && !analysis) notFound()
  const match = (type.id.startsWith("profile_")?analysis?.topFlavors:(analysis?.result.top_flavors as unknown as {flavor_id:string;model?:string;description:string;affinity:number;close?:boolean}[]|null))?.find(m => m.flavor_id === type.id)
  const legacy = analysis && (match ? match.model !== MODEL && match.model !== 'polyaxis-120-v1' : !analysis.bankVersion?.startsWith('v2'))
  const values = analysis && !legacy
    ? qualifiedScores(scoresById([...analysis.coreAxes,...analysis.facets]), analysis.axisCoverage)
    : null

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 space-y-7 text-slate-900">
      <Link className="text-violet-700 font-semibold" href={id ? '/results/'+encodeURIComponent(id)+'/types' : '/methodology?version=2#archetypes'}>
        &larr; {id ? 'Political types' : 'Methodology'}
      </Link>
      <header>
        <h1 className="text-4xl font-bold tracking-tight">{type.name}</h1>
        {match && <p className="mt-3 font-mono">{Math.round(match.affinity*100)} / 100 {legacy ? 'original score' : 'fit'} {match.close && ' / Close call'}</p>}
        <p className="mt-3 text-lg">{match?.description ?? type.description}</p>
      </header>
      {legacy ? <p>This result uses an earlier definition. Its original score has been preserved.</p> : <>
        <p>{type.rationale}</p>
        <p><strong>Context for this version. </strong>{type.interpretation}</p>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="text-xl font-semibold">{type.components.length} of 18 dimensions defined</h2>
          <p className="my-3 text-sm">Defining traits are required. Supporting traits count half as much and contextual traits a quarter. All other dimensions are left open.</p>
          {type.components.map(({axis,direction,weight}) => {
            const meta = AXES[axis]
            const v = values?.[axis]
            const target = direction === 0 ? 'Middle (-25 to +25)' : direction > 0 ? meta.pole_positive : meta.pole_negative
            const aligned = v !== undefined && (direction === 0 ? Math.abs(v)<=.25 : v*direction >= .15)
            return <div key={axis} className="border-t py-4 flex flex-wrap justify-between gap-2">
              <div><p className="text-sm text-slate-600">{weight===1?'Defining':weight===.5?'Supporting':'Contextual'} &middot; {meta.name}</p>
                <strong>{target}{direction !== 0 && <span className="font-normal text-sm"> &middot; full fit from {direction>0?"+":"-"}{100*targetFor(weight)}</span>}</strong></div>
              {values && <div className="text-sm">{v===undefined?'Insufficient answers':<>
                <p>You &middot; {Math.round(v*100)} / {Math.abs(v)<.15?'Mixed':v>0?meta.pole_positive:meta.pole_negative}</p>
                <strong className={aligned?'text-teal-700':'text-orange-800'}>{aligned ? direction===0 || v*direction>=targetFor(weight) ? 'Full fit' : 'Partial fit' : Math.abs(v)<.15?'Weak signal':'Diverges'}</strong>
              </>}</div>}
            </div>
          })}
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Basis for this definition</h2>
          <p className="text-sm">These readings inform the concepts. Polyaxis chose the dimensions, weights and thresholds.</p>
          {type.sources.map(key=><a key={key} className="block underline text-violet-700" href={references[key].url}>{references[key].title}</a>)}
          <Link className="block pt-3 font-semibold" href="/methodology?version=2#archetypes">How scoring works &rarr;</Link>
        </section>
      </>}
    </main>
  )
}
