import Link from 'next/link'
import { page } from '@/lib/seo'
import { KINDS, LABELS, kindOf, nameOf, summary } from '@/lib/labels'
import './labels.css'

export const metadata = page('/labels', '82 political ideologies and labels explained | Polyaxis',
  'Plain definitions of 82 political ideologies, traditions and positions, from distributism to deep ecology: what defines each one, with sources.')

export default function Labels() {
  return (
    <main className="paper label">
      <header>
        <h1>82 political labels, explained</h1>
        <p className="lead">These are the labels Polyaxis compares your answers with. Each page says what defines the view, where the people who hold it disagree, what it is often confused with, and which sources we used.</p>
      </header>
      {KINDS.map(([kind, heading, note]) => (
        <section key={kind} className="group" aria-labelledby={'k-' + kind.split(' ')[0]}>
          <div><h2 id={'k-' + kind.split(' ')[0]}>{heading}</h2><p>{note}</p></div>
          <ul>{LABELS.filter(l => kindOf(l.id) === kind).map(l => ({ l, name: nameOf(l.id) })).sort((a, b) => a.name.localeCompare(b.name)).map(({ l, name }) => (
            <li key={l.id}><Link href={'/labels/' + l.slug}>{name}</Link><p>{summary(l.lead, 400)}</p></li>
          ))}</ul>
        </section>
      ))}
    </main>
  )
}
