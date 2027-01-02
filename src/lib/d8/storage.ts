import 'server-only'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase-server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { privateResultId } from '../results/access-policy'
import { isModular, validPresentation, type Presentation, type Carry, type Interactions } from './edition'
import type { Answers } from './bank'
import type { Closed } from './closed'

export const STORAGE_VERSION = '08.9'
// The scoring version and unique draft owner remain stable across wording editions.
// This private envelope is unpacked before the router, scorer or sharing code sees answers.
function pack(answers: Answers, edition?: string, presentation: Presentation = {}) {
  const { orderIndex, interactions } = presentation
  if (!validPresentation(edition, orderIndex, interactions)) throw Error('Unsupported survey presentation')
  if (!edition) return answers
  if (!isModular(edition)) return { ...answers, __wording: edition }
  const closed = presentation.closed && Object.keys(presentation.closed).length ? presentation.closed : undefined
  return { ...answers, __wording: edition, __order: orderIndex, __actions: interactions, __carried: presentation.carried, __closed: closed }
}
function unpack(row: { answers: Answers }) {
  const { __wording, __order, __actions, __carried, __closed, ...answers } = row.answers as Record<string, unknown>
  if (!validPresentation(__wording, __order, __actions)) throw Error('Unsupported survey presentation')
  return { answers: answers as Answers, ...(__closed ? { closed: __closed as Closed } : {}), carried: __carried as Carry | undefined, edition: __wording as string | undefined,
    orderIndex: __order as number | undefined, interactions: __actions as Interactions | undefined }
}
/** The answers and edition of a stored row, for a link its owner made. Order, actions and carried marks stay behind. */
export function openStored(row: { answers: Answers }) {
  const { answers, edition } = unpack(row)
  return { answers, edition }
}
export type StoredResult = Presentation & {
  edition?: string
  sessionId: string
  version: string
  answers: Answers
  scores: Record<string, unknown>
  createdAt: string
}
export type StoredProgress = Presentation & {
  edition?: string
  answers: Answers
  revision: number
  version: string
  updatedAt: string
}

const secure = process.env.NODE_ENV === 'production'
const prefix = (secure ? '__Host-' : '') + 'polyaxis_d8_'
const draftCookie = prefix + 'progress'
const resultCookie = (sessionId: string) => prefix + sessionId

export async function hasPotentialDraft(): Promise<boolean> {
  const jar = await cookies()
  if (jar.get(draftCookie)?.value) return true
  // Supabase SSR stores the session in a single cookie or in numbered chunks.
  return jar.getAll().some(({ name, value }) => !!value && /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
}

// Keep guest proofs server-only. The claim route uses these same cookie names
// and verification rules so it cannot accept a UUID or a client-supplied hash.
export const claimStorage = {
  resultCookie, draftCookie, userId, guestHash, expireProof,
  async resultHashes() {
    const jar = await cookies()
    return jar.getAll().flatMap(({ name, value }) =>
      name.startsWith(prefix) && privateResultId.test(name.slice(prefix.length)) && /^[a-f0-9]{64}$/.test(value)
        ? [fingerprint(name, value)] : [])
  },
}

async function userId() {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()
  // A failed verification should never silently write an account draft as a guest.
  if (error && error.name !== 'AuthSessionMissingError') throw new Error('Unable to verify D8 owner')
  return data.user?.id ?? null
}

// Reject a queued browser save if its signed-in account changed while offline.
export async function sameDraftOwner(request: Request) {
  const expected = request.headers.get('x-d8-owner')
  if (!expected) return true
  if (!(await hasPotentialDraft())) return expected === 'guest'
  return expected === ((await userId()) ?? 'guest')
}

function fingerprint(key: string, proof: string) {
  return createHash('sha256').update(key + ':' + proof).digest('hex')
}

async function guestHash(key: string) {
  const proof = (await cookies()).get(key)?.value
  return proof && /^[a-f0-9]{64}$/.test(proof) ? fingerprint(key, proof) : null
}

async function setProof(key: string, proof: string) {
  const jar = await cookies()
  jar.set(key, proof, {
    httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 365 * 24 * 60 * 60,
  })
}

async function expireProof(key: string) {
  const jar = await cookies()
  jar.set(key, '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 })
}

// The session ID locates a result. It is never sufficient to authorize a read.
export async function saveResult(answers: Answers, scores: Record<string, unknown>, revision = 0, edition?: string, draft?: Presentation): Promise<string|null> {
  // A result holds live answers only. Follow-ups that an edit closed end with the draft.
  const presentation = { ...draft, closed: undefined }
  const sessionId = randomUUID()
  const user = await userId()
  const key = resultCookie(sessionId)
  const proof = user ? null : randomBytes(32).toString('hex')
  const resultHash = proof ? fingerprint(key, proof) : null
  if (revision) {
    const draftHash = user ? null : await guestHash(draftCookie)
    if (!user && !draftHash) return null
    const {data,error} = await supabaseAdmin.rpc('d8_finish_draft', {
      p_revision: revision, p_version: STORAGE_VERSION, p_user: user, p_draft_hash: draftHash,
      p_session: sessionId, p_result_hash: resultHash, p_answers: pack(answers, edition, presentation), p_scores: scores,
    })
    if (error) throw new Error('Unable to save D8 result')
    if (data !== true) return null
    if (draftHash) await expireProof(draftCookie)
  } else {
    const { error } = await supabaseAdmin.from('d8_results').insert({
      session_id: sessionId, version: STORAGE_VERSION, user_id: user,
      guest_hash: resultHash, answers: pack(answers, edition, presentation), scores,
    })
    if (error) throw new Error('Unable to save D8 result')
  }
  if (proof) await setProof(key, proof)
  return sessionId
}

export async function fetchResult(sessionId: string): Promise<StoredResult | null> {
  if (!privateResultId.test(sessionId)) return null
  const hash = await guestHash(resultCookie(sessionId))
  const user = await userId()
  if (!user && !hash) return null
  const query = supabaseAdmin.from('d8_results')
    .select('version,answers,scores,created_at')
    .eq('session_id', sessionId).eq('version', STORAGE_VERSION)
  // A guest result can still be opened after sign-in on its original browser.
  if (user && hash) query.or(`user_id.eq.${user},guest_hash.eq.${hash}`)
  else if (user) query.eq('user_id', user)
  else query.eq('guest_hash', hash)
  const { data, error } = await query.maybeSingle()
  if (error) throw new Error('Unable to load D8 result')
  if (!data) return null
  return { sessionId, version: data.version, ...unpack(data), scores: data.scores, createdAt: data.created_at }
}

export async function deleteResult(sessionId: string): Promise<boolean> {
  if (!privateResultId.test(sessionId)) return false
  const key = resultCookie(sessionId)
  const hash = await guestHash(key)
  const user = await userId()
  if (!hash && !user) return false
  const query = supabaseAdmin.from('d8_results').delete()
    .eq('session_id', sessionId).eq('version', STORAGE_VERSION)
  if (user && hash) query.or(`user_id.eq.${user},guest_hash.eq.${hash}`)
  else if (user) query.eq('user_id', user)
  else query.eq('guest_hash', hash)
  const { data, error } = await query.select('session_id')
  if (error) throw new Error('Unable to delete D8 result')
  if (data?.length !== 1) return false
  if (hash) await expireProof(key)
  return true
}

async function draftOwner(create: boolean) {
  const user = await userId()
  if (user) return { filter: { user_id: user }, proof: null }
  const hash = await guestHash(draftCookie)
  if (hash) return { filter: { guest_hash: hash }, proof: null }
  if (!create) return null
  const proof = randomBytes(32).toString('hex')
  return { filter: { guest_hash: fingerprint(draftCookie, proof) }, proof }
}

const progressFields = 'answers,revision,version,updated_at'
function progress(row: { answers: Answers; revision: number; version: string; updated_at: string }): StoredProgress {
  return { ...unpack(row), revision: row.revision, version: row.version, updatedAt: row.updated_at }
}

export async function fetchProgress(): Promise<StoredProgress | null> {
  const owner = await draftOwner(false)
  if (!owner) return null
  const { data, error } = await supabaseAdmin.from('d8_progress').select(progressFields)
    .match(owner.filter).eq('version', STORAGE_VERSION).maybeSingle()
  if (error) throw new Error('Unable to load D8 progress')
  return data ? progress(data) : null
}

// Revision zero creates a draft. Every subsequent save must echo the revision
// returned by the last successful read or write. A stale write returns null.
export async function saveProgress(answers: Answers, expectedRevision: number, edition?: string, presentation?: Presentation): Promise<StoredProgress | null> {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return null
  const owner = await draftOwner(expectedRevision === 0)
  if (!owner) return null
  const table = supabaseAdmin.from('d8_progress')
  const payload = pack(answers, edition, presentation)
  let query = expectedRevision === 0
    ? table.insert({ ...owner.filter, version: STORAGE_VERSION, answers: payload })
    : table.update({ answers: payload }).match(owner.filter).eq('version', STORAGE_VERSION).eq('revision', expectedRevision)
  if (expectedRevision) query = edition
    ? query.eq('answers->>__wording', edition)
    : query.is('answers->>__wording', null)
  if (expectedRevision && isModular(edition))
    query = query.eq('answers->>__order', String(presentation?.orderIndex))
  const { data, error } = await query.select(progressFields)
  if (error?.code === '23505') return null
  if (error) throw new Error('Unable to save D8 progress')
  if (!data?.length) return null
  if (owner.proof) await setProof(draftCookie, owner.proof)
  return progress(data[0])
}

export async function clearProgress(expectedRevision: number): Promise<boolean> {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) return false
  const owner = await draftOwner(false)
  if (!owner) return false
  const { data, error } = await supabaseAdmin.from('d8_progress').delete()
    .match(owner.filter).eq('version', STORAGE_VERSION).eq('revision', expectedRevision)
    .select('revision')
  if (error) throw new Error('Unable to clear D8 progress')
  return data?.length === 1
}
