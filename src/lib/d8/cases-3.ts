// The cases-3 data. The server always has it. A browser downloads it only when a page needs it, and a production build
// leaves it out of the public files altogether until the edition is released.
import { editionKey, isOpen } from './edition'

type Survey = typeof import('./cases-3-survey')
type Results = typeof import('./cases-3-results')
const loaded: { survey?: Survey; results?: Results } = {}

// `typeof window` is settled when each bundle is built, so the browser's bundle contains neither file.
export function survey(): Survey {
  if (typeof window === 'undefined') return require('./cases-3-survey')
  if (!loaded.survey) throw new Error('The cases-3 survey has not been loaded')
  return loaded.survey
}
export function results(): Results {
  if (typeof window === 'undefined') return require('./cases-3-results')
  if (!loaded.results) throw new Error('The cases-3 results have not been loaded')
  return loaded.results
}

/** Whether this edition can be read here now. Only a browser that has not loaded it answers no. */
export function isLoaded(edition?: string): boolean {
  return editionKey(edition) !== 'cases-3' || typeof window === 'undefined' || !!loaded.survey
}

/** Call before reading an edition in the browser. Older editions are always there. */
export async function loadEdition(edition: unknown, part: 'survey' | 'results' = 'survey'): Promise<void> {
  if (typeof window === 'undefined' || editionKey(edition) !== 'cases-3') return
  // The build drops the two imports where this is false, so it has to be written out here. Remove it in the same commit
  // that sets `released` in editions.ts. cases-3-join.test.mjs fails if only one of them changes.
  if (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_D8_PREVIEW_EDITION === 'cases-3') {
    const [a, b] = await Promise.all([import('./cases-3-survey'), part === 'results' ? import('./cases-3-results') : loaded.results])
    loaded.survey = a
    loaded.results = b
    return
  }
  throw new Error('This survey edition is not available')
}

/** What a survey page needs: a draft may be in any edition that is open. */
export async function loadOpenEditions(): Promise<void> {
  if (isOpen('cases-3')) await loadEdition('cases-3')
}

/** A value worked out on first use, once its data is there. */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined
  return () => (made ??= { value: make() }).value
}
