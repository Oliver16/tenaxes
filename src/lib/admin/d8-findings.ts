import 'server-only'
import { buildGenome, READINGS_VERSION } from '@/app/d8/genome-model'
import { route, type Answers } from '@/lib/d8/bank'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import taxonomy from '@/lib/d8/taxonomy.json'
import { presentProfiles } from '@/app/d8/profile-presentation'
import { catalogFor } from '@/lib/d8/catalogs'
import { editionKey } from '@/lib/d8/edition'
import type { EditionKey } from '@/lib/d8/editions'

export const D8_FINDINGS_VERSION = 'd8-findings-1' as const
const sections = ['throughlines', 'tradeoffs', 'profiles', 'unknowns', 'clarification'] as const
type Section = typeof sections[number]
type Citation = {
  id: string; kind: 'answer' | 'coverage' | 'profile'; topic: string; text: string
}
type Candidate = { id: string; text: string; citations: string[] }
export type FindingsEvidence = {
  version: typeof D8_FINDINGS_VERSION
  genomeVersion: typeof READINGS_VERSION
  edition: EditionKey
  citations: Citation[]
  candidates: Record<Section, Candidate[]>
}
type Selection = Pick<Candidate, 'id' | 'citations'>
export type Findings = { version: typeof D8_FINDINGS_VERSION } & Record<Section, Selection[]>

const limits: Record<Section, number> = {
  throughlines: 2, tradeoffs: 2, profiles: 2, unknowns: 2, clarification: 1,
}
const selectionSchema = {
  type: 'object', additionalProperties: false, required: ['id', 'citations'],
  properties: { id: { type: 'string' }, citations: { type: 'array', items: { type: 'string' } } },
}
export const D8_FINDINGS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['version', ...sections],
  properties: {
    version: { type: 'string', enum: [D8_FINDINGS_VERSION] },
    ...Object.fromEntries(sections.map(section => [
      section, { type: 'array', maxItems: limits[section], items: selectionSchema },
    ])),
  },
}

export const D8_FINDINGS_PROMPT = [
  'You are selecting findings for a private political survey review requested by its respondent.',
  'Use the supplied evidence only. Select the most cohesive documented throughline across distinct topics, then add tradeoffs that show where its application changes.',
  'A response to a hypothetical case applies to that case. Pair differences are scope and context clues.',
  'Describe profile grades as resemblance to a survey definition, with its available limits. Do not infer personal identity, protected characteristics, motives, mental health, behavior, or party membership.',
  'Treat coverage, uncertainty, skipped questions, and neutral responses as limits on interpretation. Do not turn them into opinions.',
  'Return the schema with candidate IDs and each candidate’s complete citation list. Select fewer items when evidence is thin or repetitive. Select at most one neutral clarification and only if it could resolve a material uncertainty. Output selections only.',
].join('\n')

const topics = taxonomy.home as Record<string, string>
const topicNames = taxonomy.bands as Record<string, { name?: string; title?: string }>
const yes = ['a', 'sa']
const no = ['d', 'sd']
type Theme = { name: string; text: string; signals: [string, string[]][] }
const themes: Theme[] = [
  {
    name: 'safeguards',
    text: 'You place safeguards on official power across several public decisions. Each answer identifies a different kind of safeguard.',
    signals: [
      ['S2.c/D07b/viewpoint', no], ['S2.a/D07e/regeneration', no],
      ['S3.b/Common/1', ['prohibited', 'suspicion']], ['S5b.f/Common/1', ['accessible']],
      ['S1.d.body/D07b/principle', yes],
    ],
  },
  {
    name: 'public-economic-direction',
    text: 'You allow government to shape economic outcomes through several different tools. The tools you selected indicate where that role is acceptable to you.',
    signals: [
      ['EC-04/D07c/bailout', yes], ['EC-10/Common/1', yes],
      ['EC-14/Common/1', ['targeted', 'direct']], ['EC-03/Common/2', ['preferred', 'required']],
    ],
  },
  {
    name: 'limits-on-economic-direction',
    text: 'Your answers limit several distinct ways government can steer economic outcomes. Each limit applies to the activity described in its question.',
    signals: [
      ['EC-04/D07c/bailout', no], ['EC-10/Common/1', no],
      ['EC-14/Common/1', ['none', 'rules']], ['EC-03/Common/2', ['opposed']],
    ],
  },
]

function isOpinion(answer: Answers[string] | undefined) {
  return answer !== undefined && answer !== 'skip' && answer !== 'unsure' && answer !== 'n'
}

const shownGrades = ['full', 'qualified', 'scoped', 'shared'] as const
type DisplayedProfile = {
  grade?: string
  kind?: string
  review?: boolean
  conflicts?: string[]
  evidence?: { slot?: string; role?: string; value?: number }[]
}
const gradeLimits: Record<typeof shownGrades[number], string> = {
  full: 'The survey gives this its full fit grade. That grade describes a relationship to the survey definition.',
  qualified: 'The survey gives this a qualified fit. The fit applies with qualifications.',
  scoped: 'The survey records a position with narrow scope.',
  shared: 'The survey records some shared evidence for the profile definition.',
}

export function buildFindingsEvidence(
  input: Answers, scores: Record<string, unknown>, edition?: string, orderIndex?: number,
): FindingsEvidence {
  const { used: answers, active } = route(input, edition, orderIndex)
  const bank = questionsForEdition(edition)
  const { D } = buildGenome(answers, {}, bank, edition)
  const displayed = presentProfiles(answers, scores, edition)
  const candidates: FindingsEvidence['candidates'] = { throughlines: [], tradeoffs: [], profiles: [], unknowns: [], clarification: [] }
  const citations = new Map<string, Citation>()
  function note(citation: Citation) {
    citations.set(citation.id, citation)
    return citation.id
  }
  function answerRef(slot: string) {
    const answer = answers[slot]
    const question = bank[slot]
    if (!question || !isOpinion(answer)) return
    const codes = Array.isArray(answer) ? answer : [answer]
    const response = codes.map(code => question.options[code]).join(' / ')
    return note({
      id: 'answer:' + slot, kind: 'answer', topic: topics[slot] ?? slot.split('/')[0],
      text: [question.lead, question.stem, response].filter(Boolean).join(' ').replaceAll('**', ''),
    })
  }

  for (const theme of themes) {
    const seen = new Set<string>()
    const refs: string[] = []
    for (const [slot, codes] of theme.signals) {
      const answer = answers[slot], topic = topics[slot]
      if (!topic || seen.has(topic) || typeof answer !== 'string' || !codes.includes(answer)) continue
      const ref = answerRef(slot)
      if (ref) {
        refs.push(ref)
        seen.add(topic)
      }
    }
    if (refs.length >= 2) candidates.throughlines.push({ id: 'theme:' + theme.name, text: theme.text, citations: refs })
  }

  for (const row of D.rv['01']) {
    if (candidates.tradeoffs.length >= 5) break
    const refs = [answerRef(row.left.slot), answerRef(row.right.slot)]
    if (!refs[0] || !refs[1] || refs[0] === refs[1]) continue
    const id = 'case:' + row.left.slot + '|' + row.right.slot
    if (candidates.tradeoffs.some(item => item.id === id)) continue
    candidates.tradeoffs.push({ id, text: row.note, citations: [refs[0], refs[1]] })
  }

  for (const grade of shownGrades) {
    for (const [id, name] of Object.entries(catalogFor(edition).names)) {
      if (candidates.profiles.length >= 5) break
      const row = displayed[id] as DisplayedProfile | undefined
      if (row?.kind !== 'profile' || row.grade !== grade || !Array.isArray(row.evidence)) continue
      const core = row.evidence.filter(item => item?.role === 'Core' && item.slot && typeof item.value === 'number' && isOpinion(answers[item.slot]))
      const positive = core.find(item => item.value! > 0)?.slot
      const negative = core.find(item => item.value! < 0)?.slot
      const slots = [...new Set([positive, negative].filter((slot): slot is string => !!slot))]
      if (!slots.length) continue
      const text = gradeLimits[grade] + (negative ? ' Some recorded evidence weighs against the fit.' : '')
      const refs = [note({ id: 'grade:' + id, kind: 'profile', topic: id, text: name + ' · ' + grade + '. ' + text })]
      for (const slot of slots) {
        const ref = answerRef(slot)
        if (ref) refs.push(ref)
      }
      if (refs.length >= 2) candidates.profiles.push({ id: 'fit:' + id, text: name + '. ' + text, citations: refs })
    }
  }

  const coverage = new Map<string, { total: number; open: number }>()
  for (const slot of active) {
    const topic = topics[slot]
    if (!topic) continue
    const row = coverage.get(topic) ?? { total: 0, open: 0 }
    row.total++
    if (!isOpinion(answers[slot])) row.open++
    coverage.set(topic, row)
  }
  const gaps = [...coverage].filter(([, counts]) => counts.open >= 2 && counts.open / counts.total >= 0.5)
    .sort((a, b) => b[1].open - a[1].open).slice(0, 3)
  for (const [topic, { total, open }] of gaps) {
    const name = topicNames[topic]?.title ?? topicNames[topic]?.name ?? topic
    const text = name + ' has ' + open + ' of ' + total + ' applicable questions without a stated position.'
    const citation = note({ id: 'coverage:' + topic, kind: 'coverage', topic, text })
    candidates.unknowns.push({ id: 'unknown:' + topic, text, citations: [citation] })
    candidates.clarification.push({
      id: 'clarify:' + topic, text: 'What considerations, if any, would help you decide where you stand on this topic: ' + name + '?',
      citations: [citation],
    })
  }

  const referenced = new Set(sections.flatMap(section => candidates[section].flatMap(candidate => candidate.citations)))
  return {
    version: D8_FINDINGS_VERSION, genomeVersion: READINGS_VERSION,
    edition: editionKey(edition) ?? 'original',
    citations: [...citations.values()].filter(citation => referenced.has(citation.id)), candidates,
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validateFindings(value: unknown, evidence: FindingsEvidence): Findings | null {
  if (!object(value) || value.version !== D8_FINDINGS_VERSION || evidence.version !== D8_FINDINGS_VERSION ||
      Object.keys(value).length !== sections.length + 1) return null

  const grounds = new Map(evidence.citations.map(citation => [citation.id, citation]))
  const selected = new Set<string>()
  for (const section of sections) {
    const entries = value[section]
    if (!Array.isArray(entries) || entries.length > limits[section]) return null
    for (const entry of entries) {
      if (!object(entry) || Object.keys(entry).length !== 2 || typeof entry.id !== 'string' ||
          !Array.isArray(entry.citations) || selected.has(entry.id)) return null
      const candidate = evidence.candidates[section].find(candidate => candidate.id === entry.id)
      if (!candidate || entry.citations.length !== candidate.citations.length) return null
      const refs = new Set<unknown>(entry.citations)
      if (refs.size !== candidate.citations.length || !candidate.citations.every(ref => refs.has(ref) && grounds.has(ref))) return null
      const cited = candidate.citations.map(ref => grounds.get(ref)!)
      if (section === 'throughlines' && (cited.some(ref => ref.kind !== 'answer') || new Set(cited.map(ref => ref.topic)).size < 2)) return null
      if (section === 'tradeoffs' && (cited.length !== 2 || cited.some(ref => ref.kind !== 'answer'))) return null
      if (section === 'profiles' && (!cited.some(ref => ref.kind === 'profile') || !cited.some(ref => ref.kind === 'answer'))) return null
      if ((section === 'unknowns' || section === 'clarification') && cited.some(ref => ref.kind !== 'coverage')) return null
      selected.add(entry.id)
    }
  }
  return value as Findings
}

export const D8_FINDINGS_NARRATIVE_PROMPT = [
  'Synthesize the selected findings into a short interpretation of how the respondent’s stated policy choices connect. Identify a concrete scope condition or tradeoff when selected evidence supplies one.',
  'Use plain language and distinguish the evidence from the interpretation. Discuss profile resemblance only when included among the selected findings.',
  'Each claim must carry all necessary supporting references, and any cited evidence that qualifies that claim must appear among its counter references.',
  'Use only the references available in the selected findings. Coverage evidence may explain limits. Never treat skipped, unsure, neutral, or unasked items as policy positions.',
  'Avoid assumptions about personal identity, protected characteristics, motives, moral character, health, future behavior, or party membership. Keep interpretation and limits within 400 characters each.',
].join('\n')

type NarrativeClaim = { text: string; supportingRefs: string[]; counterRefs: string[] }
export type FindingsNarrative = {
  version: typeof D8_FINDINGS_VERSION
  interpretation: NarrativeClaim | null
  limits: NarrativeClaim | null
}
const narrativeClaimSchema = {
  type: 'object', additionalProperties: false, required: ['text', 'supportingRefs', 'counterRefs'],
  properties: {
    text: { type: 'string', maxLength: 400 },
    supportingRefs: { type: 'array', items: { type: 'string' } },
    counterRefs: { type: 'array', items: { type: 'string' } },
  },
}
export const D8_FINDINGS_NARRATIVE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['version', 'interpretation', 'limits'],
  properties: {
    version: { type: 'string', enum: [D8_FINDINGS_VERSION] },
    interpretation: { anyOf: [narrativeClaimSchema, { type: 'null' }] },
    limits: { anyOf: [narrativeClaimSchema, { type: 'null' }] },
  },
}

const sensitiveInference = /\byou (?:are|must be|identify as|probably are|likely are|suffer from|belong to|will vote for|intend to vote for|have been diagnosed)\b|\byour (?:race|ethnicity|religion|sexual orientation|gender identity|mental health|medical condition|party membership|genetic ancestry|disability)\b/i
const inferredFromMissing = /\b(?:skipp\w*|unanswered|unasked|neutral|uncertain|unsure)\b.{0,60}\b(?:prove\w*|reveal\w*|betray\w*|confirm\w*|you support|you oppose)\b/i

/** Checks shape, reference scope, and obvious prohibited wording. Semantic review is required before any publication. */
export function validateFindingsNarrative(value: unknown, evidence: FindingsEvidence, selection: Findings): FindingsNarrative | null {
  if (!validateFindings(selection, evidence) || !object(value) || value.version !== D8_FINDINGS_VERSION ||
      Object.keys(value).length !== 3) return null
  const active = new Set(sections.flatMap(section => selection[section].flatMap(item => item.citations)))
  const byId = new Map(evidence.citations.filter(citation => active.has(citation.id)).map(citation => [citation.id, citation]))

  for (const key of ['interpretation', 'limits'] as const) {
    const claim = value[key]
    if (claim === null) continue
    if (!object(claim) || Object.keys(claim).length !== 3 || typeof claim.text !== 'string' ||
        !claim.text.trim() || claim.text.length > 400 || sensitiveInference.test(claim.text) || inferredFromMissing.test(claim.text) ||
        !Array.isArray(claim.supportingRefs) || !Array.isArray(claim.counterRefs) || claim.supportingRefs.length === 0) return null
    const refs = [...claim.supportingRefs, ...claim.counterRefs]
    if (new Set(refs).size !== refs.length || refs.some(ref => typeof ref !== 'string' || !byId.has(ref))) return null
    if (key === 'interpretation') {
      const support = claim.supportingRefs.map(ref => byId.get(ref)!)
      if (support.some(ref => ref.kind === 'coverage') ||
          new Set(support.filter(ref => ref.kind === 'answer').map(ref => ref.topic)).size < 2) return null
    }
  }
  return value as FindingsNarrative
}
