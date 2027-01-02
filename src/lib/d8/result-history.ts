import { editions, newest, type EditionKey } from './editions'

export type SavedResult = { id: string; date: string; guest: boolean; edition: string | null }
export type SavedDraft = { revision: number; date: string; edition: string | null }
export type ResultHistory = {
  signedIn: boolean
  records: SavedResult[]
  guestDraft: SavedDraft | null
  accountDraft: SavedDraft | null
}

export function editionName(marker: string | null) {
  const key = marker === null ? 'original' : marker
  return Object.hasOwn(editions, key) ? editions[key as EditionKey].label : 'Unknown edition'
}

export function savedDate(date: string) {
  return new Date(date).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function newestFirst(records: SavedResult[]) {
  return [...records].sort((a,b) => Date.parse(b.date) - Date.parse(a.date))
}

// Guest results in this browser are separate from account submissions.
export function resultHistory(history: ResultHistory, id: string) {
  const selected = history.records.find(row => row.id === id)
  if (!selected) return null
  const rows = newestFirst(history.records.filter(row => row.guest === selected.guest))
  const latest = rows[0]
  const currentEdition = rows.find(row => row.edition === newest)
  const draft = history.signedIn ? history.accountDraft : history.guestDraft
  return { selected, latest, currentEdition, draft, rows }
}
