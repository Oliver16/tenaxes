import 'server-only'
import { supabaseAdmin as db } from '../supabase-admin'
import { activeBank, contentSchema, launch, type Draft, type EditorState } from './bank'
export const editions = 'survey_editions'
const summary = 'edition,name,published_at,updated_at'
const fields = 'edition,name,published_at,updated_at,token,content'
export async function editionList() {
  const { data, error } = await db
    .from(editions)
    .select(summary)
    .not('published_at', 'is', null)
    .order('edition', { ascending: false })
  if (error || !data?.length) throw Error('No published bank available')
  return data as EditorState['history']
}
export async function published(edition?: number): Promise<Draft | null> {
  let q = db.from(editions).select(fields).not('published_at', 'is', null)
  if (edition !== undefined) q = q.eq('edition', edition)
  const { data, error } = await q.order('edition', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  if (!data) return null
  return { ...data, content: data.edition === 1 ? launch : contentSchema.parse(data.content) } as Draft
}
export async function loadBank(edition?: number) {
  if (edition !== undefined && (!Number.isSafeInteger(edition) || edition < 1 || edition > 2147483647))
    return null
  const row = await published(edition)
  return row && activeBank(row.content, row.edition)
}
export async function editorState(): Promise<EditorState> {
  const { data, error } = await db
    .from(editions)
    .select(fields)
    .order('edition', { ascending: false })
    .limit(2)
  if (error || !data?.length) throw Error('Cannot load survey versions')
  const live = data.find((row) => row.published_at)
  if (!live) throw Error('Missing published bank')
  const draft = data.find((row) => !row.published_at)
  return {
    live: { ...live, content: live.edition === 1 ? launch : contentSchema.parse(live.content) },
    draft: draft ? { ...draft, content: contentSchema.parse(draft.content) } : null,
    history: await editionList(),
  } as EditorState
}
