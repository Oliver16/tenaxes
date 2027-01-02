import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildFindingsEvidence, validateFindings, validateFindingsNarrative, D8_FINDINGS_VERSION,
} from './d8-findings.ts'

const makeEvidence = () => buildFindingsEvidence({
  'EC-10/Common/1': 'sa',
  'EC-04/D07c/bailout': 'a',
  'EC-03/Common/2': 'preferred',
  P1a: 'sa',
  P1b: 'sd',
  'BE-13/Common/1': 'skip',
}, {})

const select = ({ id, citations }) => ({ id, citations })
function selection(evidence) {
  return {
    version: D8_FINDINGS_VERSION,
    throughlines: evidence.candidates.throughlines.slice(0, 1).map(select),
    tradeoffs: evidence.candidates.tradeoffs.slice(0, 1).map(select),
    profiles: [],
    unknowns: [],
    clarification: evidence.candidates.clarification.slice(0, 1).map(select),
  }
}

test('builds a deterministic minimized packet using routed positions and review checks', () => {
  const packet = makeEvidence()
  assert.deepEqual(packet, makeEvidence())
  assert.equal(packet.candidates.throughlines[0].id, 'theme:public-economic-direction')
  assert.ok(packet.candidates.tradeoffs.some(row => row.id.includes('P1a') && row.id.includes('P1b')))
  assert.ok(packet.citations.some(row => row.kind === 'coverage'))
  assert.ok(!packet.citations.some(row => row.id === 'answer:BE-13/Common/1'))
  assert.ok(!Object.hasOwn(packet, 'answers'))
  assert.ok(!Object.hasOwn(packet, 'scores'))
  assert.ok(packet.citations.length < 40)
})

test('requires exact grounding and permits multiple distinct vetted clarifications', () => {
  const evidence = makeEvidence()
  const output = selection(evidence)
  assert.deepEqual(validateFindings(output, evidence), output)
  const fake = structuredClone(output)
  fake.throughlines[0].citations[0] = 'answer:invented'
  assert.equal(validateFindings(fake, evidence), null)
  const unsupported = structuredClone(output)
  unsupported.throughlines[0].citations.pop()
  assert.equal(validateFindings(unsupported, evidence), null)
  const extra = { ...output, identity: 'invented inference' }
  assert.equal(validateFindings(extra, evidence), null)
  const several = { ...output, clarification: evidence.candidates.clarification.slice(0, 2).map(select) }
  assert.equal(several.clarification.length, 2)
  assert.deepEqual(validateFindings(several,evidence), several)
})

test('narrative references have to come from selections and cannot ascribe skipped answers or sensitive traits', () => {
  const evidence = makeEvidence()
  const selected = selection(evidence)
  const claim = {
    text: 'You favor some public direction of economic outcomes through several possible tools.',
    supportingRefs: selected.throughlines[0].citations.slice(0, 2),
    counterRefs: [],
  }
  const narrative = { version: D8_FINDINGS_VERSION, interpretation: claim, limits: null }
  assert.deepEqual(validateFindingsNarrative(narrative, evidence, selected), narrative)
  for (const text of ['You are a member of that religion.', 'Skipped responses reveal your support for this policy.']) {
    assert.equal(validateFindingsNarrative({ ...narrative, interpretation: { ...claim, text } }, evidence, selected), null)
  }
  assert.equal(validateFindingsNarrative({ ...narrative, interpretation: { ...claim, counterRefs: ['answer:invented'] } }, evidence, selected), null)
  assert.equal(validateFindingsNarrative({ ...narrative, interpretation: { ...claim, supportingRefs: selected.clarification[0].citations } }, evidence, selected), null)
})
