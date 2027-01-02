// Reads and writes the lines of scripts/cases-3/profiles.json and beliefs.json, as `parse` in build_scorer.py does:
//   "A = x|y AND B = agree"   both answers are needed
//   "A != x"                  anything but x, and no answer as well
//   "A = x!"                  on a checklist: that box and no other
//   "A = ~x"                  on a checklist: that box left empty, by someone who ticked at least one box
// Safe for the browser: it holds no rules, and callers pass in the questions.
export type Term = { slot: string; codes: string[]; not?: boolean }
export type Asked = { ids: string[]; multi: boolean }
type Find = (slot: string) => Asked | undefined

const scale: Record<string, string[]> = { agree: ['a', 'sa'], disagree: ['d', 'sd'] }
export const bare = (code: string) => code.replace(/^~/, '').replace(/!$/, '')

/** Throws an error that a person can act on. */
export function parseLine(line: string, find: Find): Term[] {
  const terms = line.split(' AND ').map(part => {
    const found = /^(\S+) (!?=) (\S+)$/.exec(part)
    if (!found) throw Error('This line cannot be read: “' + part + '”')
    const [, slot, sign, text] = found
    const q = find(slot)
    if (!q) throw Error('The survey does not ask ' + slot)
    const codes = text.split('|').flatMap(code => (scale[code] && !q.ids.includes(code) ? scale[code] : [code]))
    for (const code of codes) {
      if (!q.ids.includes(bare(code))) throw Error(slot + ' has no answer ' + bare(code))
      if (code !== bare(code) && !q.multi) throw Error(slot + ' is not a checklist, so “only this box” and “left empty” cannot be used')
    }
    return sign === '!=' ? { slot, codes, not: true } : { slot, codes }
  })
  if (terms.every(t => t.not)) throw Error('A line needs at least one answer that is given')
  return terms
}

export function formatLine(terms: Term[], find: Find): string {
  return terms.map(({ slot, codes, not }) => {
    let out = [...new Set(codes)]
    for (const [word, pair] of Object.entries(scale)) {
      if (pair.every(c => out.includes(c)) && !find(slot)?.ids.includes(word)) out = [word, ...out.filter(c => !pair.includes(c))]
    }
    return slot + (not ? ' != ' : ' = ') + out.join('|')
  }).join(' AND ')
}

export const roleNames = {
  irreducible: 'Defining. A holder cannot reject it', application: 'Defining. A usual application of it',
  common: 'Usual case', contrary: 'Counts against the profile',
}
