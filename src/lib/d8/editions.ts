// One record for each survey edition that can be saved, opened or shared. Each field names the version of one part
// that the edition uses. The part itself stays in the module that owns it, in a table keyed by that name, so pages that
// only need the question bank do not also load the results readings.
//
// A released record never changes, and its names always mean the same content: saved results and drafts are read through
// it. A new edition adds a record, plus a new name and table entry for each part that differs.
// `d8_runtime/__init__.py` holds the matching list for the scorer.
export type Edition = {
  /** Answers can be saved in it. Set it when the edition is released, and leave it set if the release is taken back, so work already saved can go on. */
  released: boolean
  /** Modules in a drawn order, with paired and grouped cards. The first two editions are one fixed list. */
  modular: boolean
  /** Shown under a result. */
  label: string
  /** Completes "carried forward from the … edition". */
  carriedAs: string
  /** Slots, answer codes and gates: bank.ts */
  bank: 'original' | 'cases-2' | 'cases-3'
  /** The bank and its modules hold every condition, heading and answer order. Code adds none of its own, as it does for the released editions. */
  selfContained: boolean
  /** Modules and their 128 orders: bank.ts */
  layout: 'cases-2' | 'cases-3' | null
  /** Question and answer wording: survey-questions.ts */
  wording: 'original' | 'cases-1' | 'cases-2' | 'cases-3'
  /** Pairs and grids: survey-path.ts */
  cards: 'cases-2' | 'cases-3' | null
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
  released: true, selfContained: false,
  modular: false, label: 'Original edition', carriedAs: 'original',
  bank: 'original', layout: null, wording: 'original', cards: null, readings: 'original', catalog: '08.9', notes: null,
  matching: 'none',
  updatesFrom: [],
}
const cases1: Edition = { ...original, label: 'Scenario edition 1', carriedAs: 'first scenario', wording: 'cases-1' }
const cases2: Edition = {
  released: true, selfContained: false,
  modular: true, label: 'Module edition', carriedAs: 'module',
  bank: 'cases-2', layout: 'cases-2', wording: 'cases-2', cards: 'cases-2',
  readings: 'cases-2', catalog: '08.9', notes: 'cases-2', matching: 'none',
  updatesFrom: ['original', 'cases-1'],
}

// Releasing takes two steps. First this code ships, which can read cases-3 but gives it to nobody. Then `released` and
// `newest` change together. Until then, NEXT_PUBLIC_D8_PREVIEW_EDITION=cases-3 opens it on a development server. A
// production build ignores the variable.
const preview = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_D8_PREVIEW_EDITION === 'cases-3'
// SEAM cases-3 scorer: `readings`, `catalog`, `notes` and `matching` are still those of cases-2, so this edition has no
// results page of its own yet, and the scorer refuses it (d8_runtime/__init__.py). Name its own parts here, add their
// table entries, and remove this note when claude/cases-3-scorer is joined.
const cases3: Edition = {
  ...cases2, released: preview, selfContained: true, label: 'Scenario edition 3', carriedAs: 'third scenario',
  bank: 'cases-3', layout: 'cases-3', wording: 'cases-3', cards: 'cases-3',
  updatesFrom: ['original', 'cases-1', 'cases-2'],
}

/** Saved records name their edition, except the original, which has no marker. See `editionKey`. */
export const editions = { original, 'cases-1': cases1, 'cases-2': cases2, 'cases-3': cases3 } satisfies Record<string, Edition>
export type EditionKey = keyof typeof editions

/** Only the edition a new draft or an update gets. To ask what an edition can do, read its record. */
export const newest: Exclude<EditionKey, 'original'> = preview ? 'cases-3' : 'cases-2'
