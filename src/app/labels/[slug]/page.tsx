import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { page, SITE } from '@/lib/seo'
import { LABELS, byId, bySlug, kindOf, nameOf, positions, summary, text, type Run } from '@/lib/labels'
import '../labels.css'

export const dynamicParams = false
export const generateStaticParams = () => LABELS.map(l => ({ slug: l.slug }))
export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const l = bySlug(params.slug)
  return l ? page('/labels/' + l.slug, `${l.question} | Polyaxis`, summary(l.lead)) : {}
}

/** Text with its note numbers, each a link down to the source. */
const Cited = ({ runs }: { runs: Run[] }) => <>{runs.map(([words, ...notes], i) => (
  <span key={i}>{words}{notes.map(n => <sup key={n}><a href={'#source-' + n} aria-label={'Source ' + n}>{n}</a></sup>)}</span>
))}</>

const COL = 46, W = 20, TALL = 176, MOST = 34
function Strip({ id }: { id: string }) {
  const chromosomes = positions(id), count = chromosomes.reduce((n, c) => n + c.on.length, 0), row = TALL / MOST
  return (
    <section aria-labelledby="where">
      <h2 id="where">Where it shows on a belief genome</h2>
      <p>The survey reads this label from {count === 1 ? 'one position' : count + ' positions'}, lit here among the 412 on a full genome.</p>
      <svg className="strip" viewBox={`0 0 ${COL * 18} ${TALL + 32}`} role="img" aria-label={`Eighteen chromosomes. This label lights ${count} of 412 bands. They are listed below.`}>
        <defs><pattern id="rows" width={W} height={row} patternUnits="userSpaceOnUse"><path d={`M0 ${row - .4}H${W}`} stroke="#f6f5f2" strokeWidth=".9" /></pattern></defs>
        {chromosomes.map((c, i) => {
          const h = c.size * row, x = i * COL + (COL - W) / 2
          return (
            <g key={c.id} transform={`translate(${x} 0)`} className={c.on.length ? 'on' : undefined}>
              <clipPath id={'c' + i}><rect width={W} height={h} rx="8" /></clipPath>
              <g clipPath={`url(#c${i})`}>
                <rect width={W} height={h} className="body" />
                {c.on.map(b => <rect key={b.at} y={b.at * row} width={W} height={row} className="lit"><title>{b.name}</title></rect>)}
                <rect width={W} height={h} fill="url(#rows)" />
              </g>
              <text x={W / 2} y={TALL + 26} textAnchor="middle">{i + 1}</text>
            </g>
          )
        })}
      </svg>
      <ul className="spots">{chromosomes.map((c, i) => c.on.length > 0 && <li key={c.id}><b>{i + 1}. {c.name}</b> {c.on.map(b => b.name).join('; ')}</li>)}</ul>
    </section>
  )
}

export default function LabelPage({ params }: { params: { slug: string } }) {
  const l = bySlug(params.slug)
  if (!l) notFound()
  const url = `${SITE}/labels/${l.slug}`, name = nameOf(l.id)
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'DefinedTerm', '@id': url + '#term', name, description: text(l.lead), url, inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Polyaxis political labels', url: SITE + '/labels' } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Labels', item: SITE + '/labels' }, { '@type': 'ListItem', position: 2, name }] },
    ],
  }
  return (
    <main className="paper label">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      <header>
        <p className="crumb"><Link href="/labels">All labels</Link><span>{kindOf(l.id)}</span></p>
        <h1>{l.question}</h1>
        <p className="lead"><Cited runs={l.lead} /></p>
      </header>
      <div className="cols">
        <article>
          <section aria-labelledby="holds">
            <h2 id="holds">What defines it</h2>
            <ul className="holds">{l.beliefs.map((b, i) => <li key={i}><Cited runs={b} /></li>)}</ul>
          </section>
          <section aria-labelledby="away">
            <h2 id="away">What points away from it</h2>
            <p><Cited runs={l.away} /></p>
          </section>
          <section aria-labelledby="differ">
            <h2 id="differ">Where its holders differ</h2>
            <p><Cited runs={l.differ} /></p>
          </section>
          <section aria-labelledby="near">
            <h2 id="near">Easily confused with</h2>
            <dl>{l.near.map(n => <div key={n.id}><dt><Link href={'/labels/' + byId(n.id).slug}>{nameOf(n.id)}</Link></dt><dd><Cited runs={n.text} /></dd></div>)}</dl>
          </section>
          <Strip id={l.id} />
        </article>
        <aside aria-labelledby="sources">
          <h2 id="sources">Sources</h2>
          <ol>{l.sources.map((s, i) => (
            <li key={i} id={'source-' + (i + 1)}>{s.url ? <a href={s.url}>{s.text}</a> : s.text}. <span>{s.at}.</span></li>
          ))}</ol>
          <p>A number marks a statement drawn from that source, in our words. Statements with no number are the working definition Polyaxis uses for matching. Sources were opened in December 2026. <a href="mailto:help@polyaxis.org">Tell us about an error</a>.</p>
        </aside>
      </div>
      <div className="ask">
        <h2>Is this one of yours?</h2>
        <p>The survey compares your answers with all 82 labels and shows which ones fit, and why. Allow about 90 minutes.</p>
        <Link href="/survey">Start your survey</Link>
      </div>
    </main>
  )
}
