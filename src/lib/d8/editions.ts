// One record for each survey edition that can be saved, opened or shared. Each field names the version of one part
// that the edition uses. The part itself stays in the module that owns it, in a table keyed by that name, so pages that
// only need the question bank do not also load the results readings.
//
// A released record never changes, and its names always mean the same content: saved results and drafts are read through
// it. A new edition adds a record, plus a new name and table entry for each part that differs.
// `d8_runtime/__init__.py` holds the matching list for the scorer.
export type Edition = {
  /** Modules in a drawn order, with paired and grouped cards. The first two editions are one fixed list. */
  modular: boolean
  /** Shown under a result. */
  label: string
  /** Completes "carried forward from the … edition". */
  carriedAs: string
  /** Slots, answer codes and gates: bank.ts */
  bank: 'original' | 'cases-2'
  /** Modules and their 128 orders: bank.ts */
  layout: 'cases-2' | null
  /** Question and answer wording: survey-questions.ts */
  wording: 'original' | 'cases-1' | 'cases-2'
  /** Pairs and grids: survey-path.ts */
  cards: 'cases-2' | null
  /** Bands, positions and review prompts of the results page: readings.ts, genome-map.ts, profile-context.ts */
  readings: 'original' | 'cases-2'
  /** Published profile rules: catalogs.ts */
  catalog: '08.9'
  /** Private sentences and the extra prompts that go with them: application-readings.ts, application-prompts.ts */
  notes: 'cases-2' | null
  /** Rules that look across profiles: profile-matching.ts */
  matching: 'none'
  /** Earlier editions whose results can be updated straight to this one. What each is asked again: updates.ts */
  updatesFrom: readonly string[]
}

const original: Edition = {
  modular: false, label: 'Original edition', carriedAs: 'original',
  bank: 'original', layout: null, wording: 'original', cards: null, readings: 'original', catalog: '08.9', notes: null,
  matching: 'none',
  updatesFrom: [],
}
const cases1: Edition = { ...original, label: 'Scenario edition 1', carriedAs: 'first scenario', wording: 'cases-1' }
const cases2: Edition = {
  modular: true, label: 'Module edition', carriedAs: 'module',
  bank: 'cases-2', layout: 'cases-2', wording: 'cases-2', cards: 'cases-2',
  readings: 'cases-2', catalog: '08.9', notes: 'cases-2', matching: 'none',
  updatesFrom: ['original', 'cases-1'],
}

/** Saved records name their edition, except the original, which has no marker. See `editionKey`. */
export const editions = { original, 'cases-1': cases1, 'cases-2': cases2 } satisfies Record<string, Edition>
export type EditionKey = keyof typeof editions

/** Only the edition a new draft or an update gets. To ask what an edition can do, read its record. */
export const newest: Exclude<EditionKey, 'original'> = 'cases-2'
