import type { Answers } from '@/lib/d8/bank'
import { newest } from '@/lib/d8/editions'

type Fixture = { answers: Answers; scores: Record<string, unknown> }

/** The fictional person's result in the edition people get now. Only the one that is shown is downloaded. */
export const sample: { edition?: 'cases-3'; load: () => Promise<Fixture> } = newest === 'cases-3'
  ? { edition: newest, load: async () => (await import('./example-cases-3.json')).default as unknown as Fixture }
  : { load: async () => (await import('./example.json')).default as unknown as Fixture }
