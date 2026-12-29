import { homeProfiles } from '@/lib/v3/home-profiles'
import SearchGuide from '@/components/SearchGuide'
import { publicMetadata } from '@/lib/search'

export const metadata = publicMetadata('/political-compass')

const quadrants = [
  ['Libertarian left', 'Favors greater economic equality and fewer restrictions on personal choices.'],
  ['Libertarian right', 'Favors private exchange and fewer restrictions on personal choices.'],
  ['Authoritarian left', 'Favors greater economic equality and gives authorities more power over personal conduct.'],
  ['Authoritarian right', 'Favors private exchange and gives authorities more power over personal conduct.'],
]

export default function Compass() {
  const {axes} = homeProfiles()
  const dimensions = Array.from(new Set(axes.map(a=>a.family)))
  return <SearchGuide path="/political-compass" title="How to read a political compass test"
    intro="A political compass puts two questions on a map. How should the economy work? How much control should authorities have over everyday life?">
    <section>
      <h2>What do the four quadrants mean?</h2>
      <p>On a common two-axis map, moving right means more support for markets and private ownership. Moving up means more support for authority. Check the labels on your particular test before comparing results.</p>
      <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 sm:grid-cols-2">
        {[quadrants[2],quadrants[3],quadrants[0],quadrants[1]].map(([label,description])=>
          <div key={label} className="bg-white p-6">
            <dt className="font-bold text-violet-900">{label}</dt>
            <dd className="mt-2 text-base">{description}</dd>
          </div>)}
      </dl>
    </section>
    <section>
      <h2>Why two people can land in the same place</h2>
      <p>Imagine two neighbors who favor private businesses and broad freedom of speech. Both might land in the libertarian right quadrant. Now a town votes to restrict a protest outside a hospital.</p>
      <p>One neighbor wants a local referendum to decide. The other wants a court to protect the protesters even if most voters disagree. They share a view about speech but disagree about who should have the last word.</p>
    </section>
    <section>
      <h2>Does a center score mean I’m a moderate?</h2>
      <p>It can. It can also mean strong views pulled your average in opposite directions. Someone who wants public utilities and private control of most other industries may end up near someone with a mild preference for a mixed economy.</p>
    </section>
    <section>
      <h2>How Polyaxis shows the difference</h2>
      <p>Polyaxis gives you a profile across 18 dimensions. You can examine ownership, local control and constitutional limits separately, then compare your general principles with decisions in specific situations. There’s no direct conversion to a quadrant or a party affiliation.</p>
      <p>Allow about 45 minutes for the full test. You can pause and resume in the same browser without an account.</p>
    </section>
    <section id="dimensions">
      <h2>Explore all {dimensions.length} political dimensions</h2>
      <p>The waveform has {axes.length} points. Each represents a more specific political commitment. Open a dimension to see which commitments it contains and the two ends of each scale.</p>
      <div className="mt-6 border-b border-black/15">
        {dimensions.map((family,i)=><details key={family} className="border-t border-black/15">
          <summary className="cursor-pointer py-4 font-semibold">
            <span className="mx-2 font-mono text-sm text-violet-800">{String(i+1).padStart(2,'0')}</span> {family}
          </summary>
          {axes.filter(a=>a.family===family).map(a=><div key={a.id} className="mb-4 rounded-xl bg-white p-5 text-base">
            <h3 className="font-semibold">{a.name}</h3>
            <div className="mt-2 grid grid-cols-[1fr_auto_1fr] gap-3 text-sm text-stone-700">
              <span>{a.pole_negative}</span><span aria-label="through">↔</span><span className="text-right">{a.pole_positive}</span>
            </div>
          </div>)}
        </details>)}
      </div>
    </section>
  </SearchGuide>
}
