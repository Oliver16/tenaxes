import SearchGuide from '@/components/SearchGuide'
import { publicMetadata } from '@/lib/search'
import catalog from '@/lib/v3/rc3-catalog.json'
import definition from '@/lib/v3/rc3-definition.json'

export const metadata = publicMetadata('/political-ideologies')

export default function Ideologies() {
  return <SearchGuide path="/political-ideologies" title="Which political ideology fits my views?"
    intro="Start with a decision you care about. Two traditions can agree that power belongs closer to home and still disagree about whether elected representatives or voters should exercise it.">
    <section>
      <h2>Compare political traditions</h2>
      <p>For example, compare Federal Constitutionalist with Devolved Direct Democracy below. Both favor local authority. One comparison also asks how difficult it should be to amend the rules. The other asks who should vote on policy.</p>
      <p>The <a className="text-violet-800 underline" href="/political-compass#dimensions">18 dimensions and 37 commitments</a> describe your answers. Separately, Polyaxis offers {catalog.length} named comparisons. Each covers two specific positions. You can share both and disagree with other parts of the tradition. The test reports overlap and leaves your political identity up to you.</p>
      <nav aria-label="Political traditions" className="mt-6 grid gap-x-5 sm:grid-cols-2">
        {catalog.map(p=><a key={p.id} href={'#'+p.id} className="border-t border-black/15 py-3 text-base font-semibold text-violet-800">{p.name} ↓</a>)}
      </nav>
    </section>
    {catalog.map(p=><section key={p.id} id={p.id} className="scroll-mt-24 rounded-2xl bg-white p-5 sm:p-8">
      <h2>{p.name}</h2>
      <p>{p.summary}</p>
      {p.terms.map(t=>{
        const scope = definition.scopes.find(s=>s.id===t.id)!
        const [locator,extra] = t.locator.split(/(https?:\/\/\S+)/)
        return <div key={t.id} className="mt-5 border-t pt-4 text-base">
          <h3 className="font-semibold">{t.direction===1?scope.positive:scope.negative}</h3>
          <p className="my-2">{t.justification}</p>
          <div className="break-words text-sm">
            <a href={t.source} className="text-violet-800 underline">{new URL(t.source).hostname}</a> · {locator}
            {extra && <a href={extra} className="text-violet-800 underline">{new URL(extra).hostname}</a>}
          </div>
        </div>
      })}
      <p className="mt-5 rounded-lg bg-stone-100 p-4 text-base"><strong>Limits of this comparison. </strong>{p.scope}</p>
    </section>)}
  </SearchGuide>
}
