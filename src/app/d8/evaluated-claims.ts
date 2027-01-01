// Which defining beliefs a saved profile record was actually graded on.
// Display only: it reads the record and never changes a grade.
//
// For a few profiles the scorer replaces the published claims with one new claim built from the person's own
// answers, such as AUTH.PH.87. The catalog has no entry for it, so counting against the catalog finds nothing and a
// full match would read "agrees on 0 of 1". These rules come from the record's own evidence instead.
type Evidence = { slot?: string; claim?: string; role?: string; value?: number }
type Row = { rules?: unknown; split?: { support?: string[]; oppose?: string[] }; evidence?: Evidence[] }
type Rule = { role: string; family: string; claim: string; seen?: { slot: string; value: number }[] }
type Rules = Record<string, Rule>

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

/**
 * The rules to show for one record, or null when the catalog already covers every claim in it.
 * A claim the catalog does not know has no text, so it carries the answers it was read from. If one of them cannot be
 * worded at all, no count would be honest and the result is empty, which leaves the count off the card.
 */
export function evaluatedRules(row: Row, catalog: Rules, asked: (slot: string) => boolean): Rules | null {
  if (row.rules) return null
  const split = [...(row.split?.support ?? []), ...(row.split?.oppose ?? [])]
  const evidence = row.evidence ?? []
  const ids = [...new Set([...split, ...evidence.flatMap(e => e.claim ? [e.claim] : [])])]
  const unknown = ids.filter(id => !has(catalog, id))
  if (!unknown.length) return null
  const out: Rules = {}
  for (const id of unknown) {
    const own = evidence.filter(e => e.claim === id)
    const seen = own.flatMap(e => e.slot && typeof e.value === 'number' && asked(e.slot) ? [{ slot: e.slot, value: e.value }] : [])
    if (!seen.length) return {}
    out[id] = { role: own[0].role ?? 'Core', family: id, claim: '', seen }
  }
  // The new claim stands in for the published ones. Keep the catalog only if the record also used it.
  return ids.length > unknown.length ? { ...catalog, ...out } : out
}

/** Every record of one result, each carrying the rules it was graded on when the catalog cannot supply them. */
export function withEvaluatedRules(rows: Record<string, unknown>, catalog: Record<string, unknown>, asked: (slot: string) => boolean) {
  return Object.fromEntries(Object.entries(rows).map(([id, raw]) => {
    if (!raw || typeof raw !== 'object') return [id, raw]
    const rules = evaluatedRules(raw as Row, (catalog[id] ?? {}) as Rules, asked)
    return [id, rules ? { ...raw, rules } : raw]
  }))
}
