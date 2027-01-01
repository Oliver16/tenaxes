import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const labels = read("./labels.json"), slugs = read("./label-slugs.json"), { names } = read('./d8/catalog.json')
const runs = l => [l.lead, ...l.beliefs, l.away, l.differ, ...l.near.map(n => n.text)].flat()

test('every profile has one page at one address', () => {
  assert.deepEqual(labels.map(l => l.id).sort(), Object.keys(names).sort())
  assert.equal(new Set(labels.map(l => l.slug)).size, labels.length)
  for (const l of labels) {
    assert.match(l.slug, /^[a-z-]+$/)
    assert.equal(slugs[names[l.id].replace(/ \([A-Z]{2}\)$/, '')], l.slug)
    assert.ok(`${l.question} | Polyaxis`.length <= 62, l.slug)
  }
})

test('every page cites a source, and every note leads to one', () => {
  for (const l of labels) {
    const notes = new Set(runs(l).flatMap(r => r.slice(1)))
    assert.ok(l.sources.length, l.slug)
    assert.deepEqual([...notes].sort((a, b) => a - b), l.sources.map((_, i) => i + 1), l.slug)
    for (const s of l.sources) { assert.ok(s.text && s.at, l.slug); if (s.url) new URL(s.url) }
  }
})

test('pages are complete and their links go somewhere', () => {
  for (const l of labels) {
    assert.ok(l.beliefs.length && l.away.length && l.differ.length, l.slug)
    assert.equal(l.near.length, 2, l.slug)
    for (const n of l.near) assert.ok(n.id in names && n.id !== l.id, l.slug)
    assert.ok(!/\[|\]|  /.test(runs(l).map(r => r[0]).join('')), l.slug)
  }
})
