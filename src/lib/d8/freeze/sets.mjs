import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const here = name => new URL(name, import.meta.url)
export const read = name => JSON.parse(readFileSync(here(name), 'utf8'))
export const root = new URL('../../../../', import.meta.url)
export const viewScores = () => JSON.parse(gunzipSync(readFileSync(here('view-scores.json.gz'))).toString('utf8'))
/** Key order counts, as it does in a stored or transmitted record. */
export const print = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 20)

/** Every pinned answer set: { name, on, answers }. */
export function answerSets() {
  const { alphabet, answers: seen, sets } = read('inputs.json')
  const slots = Object.entries(seen)
  return sets.map(([name, on, row]) => ({
    name, on,
    answers: Object.fromEntries([...row].flatMap((mark, i) => {
      if (mark === '.') return []
      const [slot, values] = slots[i], raw = values[alphabet.indexOf(mark)]
      return [[slot, raw.startsWith('=') ? raw.slice(1) : raw.split('|')]]
    })),
  }))
}
export const editionsOf = on => on === 'cases-2' ? ['cases-2'] : on === 'earlier' ? [undefined, 'cases-1'] : [undefined, 'cases-1', 'cases-2']
export const nameOf = edition => edition ?? 'original'
