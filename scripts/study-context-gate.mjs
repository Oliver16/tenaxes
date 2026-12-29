// Research only. Run with node --import tsx scripts/study-context-gate.mjs
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { original, coverageWarnings } from '../src/lib/v3/bank.ts'
import { interpretRc3, rc3Bank, RC3_PRIORITY } from '../src/lib/v3/rc3-profile.ts'
import { reviewCases, proposal } from '../src/lib/v3/context-audit.ts'
import { rc3CandidatePatterns } from '../src/lib/v3/rc3-catalog.ts'
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
const json = (p) => JSON.parse(read(p))
const panelRoot = process.env.PANEL_ROOT || 'docs/blind-panel/v3-fresh'
const replacements = json('docs/context-replacements.json')
const replaced = new Set(replacements.map((r) => r.slot))
const revised = reviewCases.reduce((items, r) => proposal(items, r).next, original.items)
const candidate = revised.map((q) => ({ ...q, ...replacements.find((r) => r.slot === q.slot) }))
const mirror = candidate.map((q) =>
  q.slot === 348 ? { ...q, contextFamily: candidate.find((x) => x.slot === 235).contextFamily } : q,
)
assert.equal(candidate.length + RC3_PRIORITY, 362)
assert.equal(replaced.size, 3)
assert.ok(candidate.every((q) => q.weight === 1))
const roots = rc3Bank.roots.map((r) => ({ ...r, held: r.disposition === 'Revise/withhold' }))
const groups = [...roots, ...rc3Bank.scopes.map((q) => ({ id: q.id, name: q.positive, scopes: [q.id] }))]
const catalog = rc3CandidatePatterns.map((p) => [p.id, p.terms.map((t) => [t.id, t.direction])])
const direction = (x) => (x >= 0.15 ? 1 : x <= -0.15 ? -1 : 0)
function model(items, extra = []) {
  const prepare = ({ id, scopes, held, name }) => {
    const rows = items.filter((q) => scopes.includes(q.claimId))
    const sub = scopes.length > 1 ? scopes.map((s) => rows.filter((q) => q.claimId === s)) : []
    const unique = new Map()
    const add = (x) => {
      if (!unique.has(x)) unique.set(x, unique.size)
      return unique.get(x)
    }
    const entries = rows.map((q) => [q.slot, q.key, add(q.contextFamily)])
    assert.ok(unique.size < 31)
    const pop = (x) => {
      let n = 0
      while (x) {
        x &= x - 1
        n++
      }
      return n
    }
    function score(a, rule, ignoreHold = false, drop = -1) {
      if (held && !ignoreHold) return 0
      let plus = 0,
        minus = 0,
        np = 0,
        nn = 0,
        pc = 0,
        nc = 0
      for (const [slot, k, c] of entries) {
        const v = a[slot]
        if (slot === drop || typeof v !== 'number') continue
        if (k === 1) {
          np++
          plus += v
          pc |= 1 << c
        } else {
          nn++
          minus -= v
          nc |= 1 << c
        }
      }
      if (!np || !nn || np + nn < Math.ceil(0.7 * rows.length)) return 0
      const p = plus / (2 * np),
        n = minus / (2 * nn),
        d = direction((plus + minus) / (2 * (np + nn)))
      if (!d) return 0
      if (rule === 'current') {
        if (pop(pc) < 2 || pop(nc) < 2 || direction(p) !== d || direction(n) !== d) return 0
      } else {
        if (pop(pc | nc) < 3) return 0
        if (rule === 'deadband' ? direction(p) === -d || direction(n) === -d : d * p < 0 || d * n < 0)
          return 0
      }
      for (const child of sub) {
        let total = 0,
          count = 0,
          first,
          distinct = false
        for (const q of child) {
          const v = a[q.slot]
          if (q.slot === drop || typeof v !== 'number') continue
          count++
          total += v * q.key
          if (!first) first = q.contextFamily
          else if (first !== q.contextFamily) distinct = true
        }
        if (distinct && direction(total / (2 * count)) === -d) return 0
      }
      return d
    }
    return { id, name, rows, score }
  }
  return new Map([...groups, ...extra].map((g) => [g.id, prepare(g)]))
}
const answers = (items, f) => Object.fromEntries(items.map((q) => [q.slot, f(q)]))
function structural(items, rule) {
  const m = model(items),
    a = answers(items, (q) => 2 * q.key)
  const eligible = [...m.values()].filter((g) => g.score(a, rule)).map((g) => g.id)
  return {
    contexts: new Set(items.map((q) => q.contextFamily)).size,
    topics: eligible.filter((id) => !id.startsWith('commitment')).length,
    commitments: eligible.filter((id) => id.startsWith('commitment')).length,
    unreachable: catalog
      .filter(([, terms]) => terms.some(([id]) => !eligible.includes(id)))
      .map(([id]) => id),
    eligible,
  }
}
const results = { structural: {}, panels: {}, controls: {} }
const includePanels = !process.argv.includes('--synthetic-only')
const versions = {
  original: original.items,
  first: json('docs/context-review-first-pass.json').reduce((a, r) => proposal(a, r).next, original.items),
  revised,
  mirror,
  candidate,
}
for (const [version, items] of Object.entries(versions))
  for (const rule of ['current', 'proposed']) {
    const key = version + '_' + rule
    const { eligible, ...out } = structural(items, rule)
    const baseline = structural(original.items, 'current').eligible
    results.structural[key] = {
      ...out,
      lost: baseline.filter((i) => !eligible.includes(i)),
      added: eligible.filter((i) => !baseline.includes(i)),
    }
  }
results.legacyBlocks = coverageWarnings({ ...original, items: candidate })
function tsv(p) {
  const [header, ...lines] = read(panelRoot + '/' + p)
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split('\t'))
  return Object.fromEntries(
    header
      .slice(1)
      .map((id, i) => [id, Object.fromEntries(lines.map((row) => [Number(row[0]), row[i + 1]]))]),
  )
}
function loadPanel(second) {
  const prefix = second ? 'claude-independent/' : ''
  const bank = json(panelRoot + '/' + prefix + 'blind-bank.json').items
  assert.deepEqual(
    bank,
    original.items.map(({ slot, question, premise }) => ({ slot, question, premise })),
  )
  const responses = second
    ? tsv(prefix + 'responses.tsv')
    : Object.assign(
        {},
        ...['a', 'b', 'c'].map((x) =>
          tsv('author-' + x + '/' + (x === 'c' ? 'selected-' : '') + 'responses.tsv'),
        ),
      )
  const first = second
    ? tsv(prefix + 'review/reviewer-1/expectations.tsv')
    : Object.assign(
        {},
        ...['a', 'b', 'c'].map((x, i) =>
          tsv('author-' + x + '/review-by-' + 'cab'[i] + '-expectations.tsv'),
        ),
      )
  const other = second ? tsv(prefix + 'review/reviewer-2/expectations.tsv') : first
  const ids = second ? Object.keys(responses) : json(panelRoot + '/FREEZE.json').primaryIds
  assert.equal(ids.length, 24)
  const side = (s) => (s.startsWith('L') ? 1 : s.startsWith('R') ? -1 : 0)
  return ids.map((id) => {
    const a = answers(original.items, (q) => {
      const raw = responses[id][q.slot]
      assert.ok(['U', 'S', '-2', '-1', '0', '1', '2'].includes(raw))
      return raw === 'U' ? null : raw === 'S' ? 'skip' : Number(raw)
    })
    const expected = roots.map((_, i) => {
      const x = first[id][i + 1],
        y = other[id][i + 1]
      return x === 'M' || y === 'M' ? 'M' : side(x) === side(y) ? side(x) : 0
    })
    return { id, a, expected }
  })
}
function screen(a) {
  const vs = Object.values(a).filter((v) => typeof v === 'number')
  return (
    vs.length > 0 &&
    Math.max(vs.filter((v) => v > 0).length, vs.filter((v) => v < 0).length) >= 0.9 * vs.length
  )
}
function panel(rows, items, rule, ignoreHold = false, mask = false) {
  const m = model(items)
  const out = {
    correct: 0,
    wrong: 0,
    missed: 0,
    mixedCalled: 0,
    mixed: 0,
    asserted: 0,
    omissions: 0,
    changed: 0,
    reversed: 0,
    fragile: 0,
    screened: 0,
    patternMatches: 0,
  }
  for (const row of rows) {
    const a = { ...row.a }
    if (mask) for (const k of replaced) delete a[k]
    const blocked = rule !== 'current' && screen(a)
    if (blocked) out.screened++
    if (!blocked)
      out.patternMatches += catalog.filter(([, terms]) =>
        terms.every(([id, d]) => m.get(id).score(a, rule) === d),
      ).length
    const p = rule === 'current' && !ignoreHold ? interpretRc3(a, { ...original, items }) : null
    if (p)
      for (const s of [...p.scopes, ...p.commitments])
        assert.equal(m.get(s.id).score(a, rule), s.supportedDirection, s.id)
    for (const [i, r] of roots.entries()) {
      const g = m.get(r.id),
        d = blocked ? 0 : g.score(a, rule, ignoreHold),
        e = row.expected[i]
      if (e === 'M') {
        out.mixed++
        if (d) out.mixedCalled++
      } else if (e) out[!d ? 'missed' : d === e ? 'correct' : 'wrong']++
      if (!d) continue
      out.asserted++
      let fragile = false
      for (const q of g.rows) {
        if (typeof a[q.slot] !== 'number') continue
        out.omissions++
        const b = g.score(a, rule, ignoreHold, q.slot)
        if (b !== d) {
          out.changed++
          fragile = true
          if (b === -d) out.reversed++
        }
      }
      if (fragile) out.fragile++
    }
  }
  return out
}
const mirrors = [
  [9, 13],
  [22, 26],
  [25, 233],
  [34, 361],
  [44, 45],
  [72, 75],
  [77, 79],
  [83, 357],
  [113, 116],
  [163, 335],
  [228, 236],
  [240, 244],
  [248, 249],
  [251, 349],
  [307, 337],
  [323, 324],
  [345, 346],
  [354, 355],
  [358, 359],
]
function quality(rows) {
  const out = rows.map(({ id, a }) => {
    const values = Object.values(a).filter((v) => typeof v === 'number')
    const pairs = mirrors.filter(([x, y]) => Number.isFinite(a[x]) && Number.isFinite(a[y]))
    const directional = pairs.filter(([x, y]) => a[x] && a[y])
    return {
      id,
      n: values.length,
      agree: values.filter((v) => v > 0).length / values.length,
      numericPairs: pairs.length,
      directional: directional.length,
      bothAgree: directional.filter(([x, y]) => a[x] > 0 && a[y] > 0).length,
      bothDisagree: directional.filter(([x, y]) => a[x] < 0 && a[y] < 0).length,
    }
  })
  const summary = (set) =>
    Object.fromEntries(
      ['numericPairs', 'directional', 'bothAgree', 'bothDisagree'].map((k) => [
        k,
        set.reduce((s, p) => s + p[k], 0),
      ]),
    )
  return {
    all: summary(out),
    engaged: summary(out.filter((p) => p.n >= 220)),
    min: Math.min(...out.map((p) => p.agree)),
    max: Math.max(...out.map((p) => p.agree)),
    above60: out.filter((p) => p.agree > 0.6).length,
    people: out,
  }
}
if (includePanels)
  for (const [n, second] of [
    ['fresh', false],
    ['independent', true],
  ]) {
    const rows = loadPanel(second)
    const runs = (results.panels[n] = { quality: quality(rows) })
    const baseline = model(original.items)
    const trial = model(candidate)
    const shared = { calls: 0, trials: 0, currentChanges: 0, candidateChanges: 0 }
    for (const row of rows) {
      const a = { ...row.a }
      for (const k of replaced) delete a[k]
      if (screen(a)) continue
      for (const r of roots) {
        const b = baseline.get(r.id),
          c = trial.get(r.id),
          d = b.score(a, 'current')
        if (!d || c.score(a, 'proposed') !== d) continue
        shared.calls++
        for (const q of b.rows)
          if (typeof a[q.slot] === 'number') {
            shared.trials++
            if (b.score(a, 'current', false, q.slot) !== d) shared.currentChanges++
            if (c.score(a, 'proposed', false, q.slot) !== d) shared.candidateChanges++
          }
      }
    }
    runs.sameCalls = shared
    for (const [key, items, rule, unheld, mask] of [
      ['historical', original.items, 'current', true, false],
      ['live', original.items, 'current'],
      ['ruleOnly', original.items, 'proposed'],
      ['regroup', revised, 'current'],
      ['regroupProposed', revised, 'proposed'],
      ['liveCommon', original.items, 'current', false, true],
      ['candidateCommon', candidate, 'proposed', false, true],
      ['candidateDeadband', candidate, 'deadband', false, true],
    ]) {
      runs[key] = panel(rows, items, rule, unheld, mask)
    }
    console.log(
      n,
      runs.quality.all,
      runs.quality.engaged,
      runs.quality.min,
      runs.quality.max,
      runs.quality.above60,
    )
  }

// Enumerate missing responses without assigning a persona a view on new wording.
const m = model(candidate)
const possibilities = [null, -2, -1, 0, 1, 2]
if (includePanels)
  for (const [n, second] of [
    ['fresh', false],
    ['independent', true],
  ]) {
    const rows = loadPanel(second)
    const possible = (results.panels[n].replacementBounds = {})
    for (const id of ['commitment-30', 'commitment-34']) {
      const g = m.get(id),
        index = roots.findIndex((r) => r.id === id)
      const out = { expected: 0, alwaysCorrect: 0, possiblyCorrect: 0, possiblyWrong: 0, undetermined: 0 }
      for (const row of rows) {
        const a = { ...row.a }
        const dirs = new Set()
        for (const x of possibilities)
          for (const y of possibilities)
            for (const z of possibilities) {
              a[210] = x
              a[235] = y
              a[348] = z
              dirs.add(screen(a) ? 0 : g.score(a, 'proposed'))
            }
        if (dirs.size > 1) out.undetermined++
        const e = row.expected[index]
        if (typeof e !== 'number' || !e) continue
        out.expected++
        if (dirs.has(e)) {
          out.possiblyCorrect++
          if (dirs.size === 1) out.alwaysCorrect++
        }
        if (dirs.has(-e)) out.possiblyWrong++
      }
      possible[id] = out
    }
  }
const proxy = json('docs/context-proxy-controls.json')
const branches = Object.entries(proxy.branches).map(([id, scopes]) => ({ id, scopes }))
function controls(items, rule, N = 100000) {
  const map = model(items, branches)
  const pools = [catalog, Object.entries(proxy.patterns)]
  const ids = [...new Set(pools.flatMap((ps) => ps.flatMap(([, terms]) => terms.map((t) => t[0]))))]
  const terms = ids.map((id) => map.get(id))
  const tables = pools.map((ps) =>
    ps.map(([id, req]) => ({ id, req: req.map(([id, d]) => [ids.indexOf(id), d]), hits: 0 })),
  )
  const score = (a) => terms.map((g) => g.score(a, rule))
  const hits = (v, req) => req.every(([i, d]) => v[i] === d)
  const expert = catalog.find(([id]) => id === 'democratic_technical_delegation')
  const clash = answers(items, () => 0)
  for (const [id, d] of expert[1]) for (const q of map.get(id).rows) clash[q.slot] = q.key * d * 2
  clash[345] = 2
  clash[346] = 2
  const mirrorContradictionMatched = hits(score(clash), tables[0].find((t) => t.id === expert[0]).req)
  let tested = 0
  for (const value of [-2, -1, 0, 1, 2, null, 'skip']) {
    const a = answers(items, () => value)
    for (const g of map.values()) assert.equal(g.score(a, rule), 0, g.id + ' straight-line')
  }
  for (const t of tables.flat()) {
    for (const [i, d] of t.req) {
      const a = answers(items, () => 0)
      for (const [k, sign] of t.req)
        for (const q of terms[k].rows) a[q.slot] = 2 * q.key * (k === i ? -sign : sign)
      assert.ok(!hits(score(a), t.req), t.id + ' contradicted term')
      for (const q of terms[i].rows) a[q.slot] = d * (q.key === 1 ? 2 : 1)
      assert.ok(!hits(score(a), t.req), t.id + ' opposite key')
      tested += 2
    }
  }
  let vetoes = 0
  for (const g of map.values()) {
    if (g.rows.length < 4) continue
    for (const claim of new Set(g.rows.map((q) => q.claimId))) {
      const subset = g.rows.filter((q) => q.claimId === claim)
      if (new Set(subset.map((q) => q.contextFamily)).size < 2 || subset.length === g.rows.length) continue
      const a = answers(items, (q) => q.key * (q.claimId === claim ? -1 : 2))
      const single = model(items, [{ id: 'test', scopes: [...new Set(g.rows.map((q) => q.claimId))] }]).get(
        'test',
      )
      const pooled = g.rows.reduce((v, q) => v + (q.key * a[q.slot]) / 2, 0) / g.rows.length
      if (pooled >= 0.15) {
        assert.equal(single.score(a, rule), 0)
        vetoes++
      }
    }
  }
  let seed = 20261229
  function draw() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * 5) - 2
  }
  const any = [0, 0],
    a = new Int8Array(363)
  let screened = 0
  for (let i = 0; i < N; i++) {
    let agree = 0,
      disagree = 0
    for (const q of items) {
      const x = draw()
      a[q.slot] = x
      if (x > 0) agree++
      if (x < 0) disagree++
    }
    if (rule !== 'current' && Math.max(agree, disagree) >= 0.9 * items.length) {
      screened++
      continue
    }
    const v = score(a)
    tables.forEach((table, j) => {
      let matched = false
      for (const t of table)
        if (hits(v, t.req)) {
          matched = true
          t.hits++
        }
      if (matched) any[j]++
    })
  }
  return {
    N,
    screened,
    mirrorContradictionMatched,
    contradictions: tested,
    childVetoes: vetoes,
    ...Object.fromEntries(
      tables.map((table, j) => [
        j ? 'historicalProxies' : 'productionPatterns',
        {
          any: any[j],
          perPattern: Object.fromEntries(table.map((t) => [t.id, t.hits])),
          aboveLimit: table.filter((t) => t.hits > N * 0.02).map((t) => t.id),
        },
      ]),
    ),
  }
}
for (const [key, items, rule] of [
  ['original', original.items, 'current'],
  ['proposed', candidate, 'proposed'],
  ['deadband', candidate, 'deadband'],
]) {
  results.controls[key] = controls(items, rule)
  console.log(key, results.controls[key].mirrorContradictionMatched)
}
if (includePanels) {
  assert.deepEqual(
    ['correct', 'wrong', 'missed', 'changed', 'omissions'].map(
      (k) => results.panels.independent.historical[k],
    ),
    [153, 1, 56, 854, 2836],
  )
  fs.writeFileSync('docs/context-gate-results.json', JSON.stringify(results, null, 2) + '\n')
} else {
  const frozen = json('docs/context-gate-results.json')
  assert.deepEqual(results.controls, frozen.controls)
  assert.deepEqual(results.structural, frozen.structural)
}
const test = results.controls.proposed
const passed =
  !test.mirrorContradictionMatched &&
  !test.productionPatterns.aboveLimit.length &&
  !test.historicalProxies.aboveLimit.length
console.log('Candidate release screen', passed ? 'PASS' : 'FAIL', test.productionPatterns.aboveLimit)
if (!passed && process.argv.includes('--require-pass')) process.exitCode = 1
