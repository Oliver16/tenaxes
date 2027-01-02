import type { ShownLine } from '@/lib/admin/matching-map'

const how = { alone: ' and no other box', empty: ', left empty' }
/** Each item is one way on its own. Everything inside an item is needed together. */
export function Lines({ lines }: { lines: ShownLine[] }) {
  return (
    <ul className="lines">{lines.map((line, i) => <li key={i}>{line.map((t, n) => (
      <p key={n}>{n > 0 && <i>and also </i>}{t.text} <b>{t.but && 'Any answer except '}{t.choices.map((c, k) => (k ? ' or ' : '') + '“' + c.label.replace(/\.$/, '') + '”' + (c.how ? how[c.how] : '')).join('')}{t.but && ', or no answer'}</b></p>
    ))}</li>)}</ul>
  )
}
