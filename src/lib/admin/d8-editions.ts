// The editions the admin dashboard can show, newest first. Taken from the registry, so a new edition appears here when
// it is released. The dashboard runs in the browser, so this file must not import anything server-only.
import { editions, type EditionKey } from '@/lib/d8/editions'

/** Where the dashboard says something different from the line under a result. */
const labels: Partial<Record<EditionKey, string>> = { 'cases-1': 'Earlier case edition' }

export const adminEditions = (Object.keys(editions) as EditionKey[]).filter(id => editions[id].released).reverse()
  .map(id => ({ id, label: labels[id] ?? editions[id].label }))
