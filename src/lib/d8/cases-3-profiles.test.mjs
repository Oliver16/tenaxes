// Holds the cases-3 profile texts to what the owner approved on 2027-01-01: Part 8 of the review (82 descriptions and
// "matches when" lines, two new names, electoral autocracy as a finding) and the line for the populist radical right in Part 14.
// Three texts were then corrected to follow those decisions: see `carried_through` in the packet's owner-authorized-fixes.json.
// National Socialism was added afterwards at the owner's request. Its texts are checked on their own, so the 82 approved ones keep their checksum.
// If a checksum fails, someone changed approved text. Update it only for a change the owner approved.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import released from './catalog.json' with { type: 'json' }
import sources from './cases-3-profile-sources.json' with { type: 'json' }
import texts from './cases-3-profile-texts.json' with { type: 'json' }

const load = async path => { const m = await import(path); return m.default && Object.keys(m).length === 1 ? m.default : m }
const { catalogFor } = await load('./catalogs.ts')
const { buildGenome } = await load('../../app/d8/genome-model.ts')
const ids = Object.keys(released.names).sort(), added = ['AUTH.NS'], all = [...ids, ...added].sort()
const sum = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const list = fields => ids.map(id => [id, ...fields.map(f => texts[id][f])])

test('every profile has an approved description and "matches when" line, and its sources', () => {
  assert.equal(ids.length, 82)
  assert.deepEqual(Object.keys(texts).sort(), all)
  assert.deepEqual(Object.keys(sources).sort(), all)
  for (const id of all) {
    for (const field of ['name', 'description', 'matches_when']) assert.ok(texts[id][field]?.trim(), id + ' has no ' + field)
    // Three older works were listed without being opened, and have no link.
    assert.ok(sources[id].length && sources[id].every(s => s.author && s.title && (s.url || s.opened === false)), id)
  }
})

test('the texts and sources are the approved ones, character for character', () => {
  assert.equal(sum(list(['description', 'matches_when'])), 'bc55483766af81e7ab04ca7d38180e782bf1026ad9f68dc24242f81d0ab4d29b')
  assert.equal(sum(ids.map(id => [id, sources[id]])), 'd00ec32ee4c6b6684d3f2d340adba692dc7598d57ec146a718211c7fea427cb9')
})

test('the added profile says what the survey cannot see, and its sources were opened', () => {
  assert.match(texts['AUTH.NS'].description, /centered on antisemitism, and this survey has no question about it/)
  assert.ok(sources['AUTH.NS'].length >= 3 && sources['AUTH.NS'].every(s => s.opened && s.read && /^https:/.test(s.url)))
  assert.ok(sources['AUTH.NS'].some(s => s.type === 'primary'))
})

test('two profiles have a new name and one has a finding sentence, as approved', () => {
  assert.deepEqual(ids.filter(id => texts[id].name !== released.names[id]).map(id => [released.names[id], texts[id].name]),
    [['Personalism', 'Personalist rule'], ['Moral objectivist', 'Moral universalist']])
  assert.deepEqual(ids.filter(id => texts[id].finding).map(id => [id, texts[id].finding]),
    [['AUTH.EA', 'Your answers describe elections the governing party cannot lose.']])
})

test('the results page gets the texts in cases-3 and in no released edition', () => {
  const page = edition => buildGenome({}, {}, undefined, edition).C
  assert.deepEqual(page('cases-3').texts, texts)
  const view = readFileSync(new URL('../../app/d8/genome-view.js', import.meta.url), 'utf8')
  for (const field of ['description', 'matches_when', 'finding']) assert.ok(view.includes('E(tx.' + field + ')'), 'the card no longer shows ' + field)
  assert.equal(page('cases-3').names['AUTH.PER'], 'Personalist rule')
  for (const edition of [undefined, 'cases-1', 'cases-2']) {
    assert.ok(!('texts' in catalogFor(edition)) && !('texts' in page(edition)))
    assert.deepEqual(page(edition).names, released.names)
  }
})
