'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ShownDraft } from '@/lib/admin/drafts'
import x from '../author.module.css'

/** The dialog that both kinds of draft are written in. It saves a row in the drafts table and nothing else. */
export function Editor({ title, draft, dirty, body, close, saved, children }: {
  title: string; draft?: ShownDraft; dirty: boolean; body: (note: string) => object; close: () => void; saved: () => void; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [note, setNote] = useState(draft?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState(draft?.stale ? 'The text has changed since this draft was written. Reject the draft first, then start a new one.' : '')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const changed = dirty || note !== (draft?.note ?? '')
  const cancel = () => { if (!busy && (!changed || confirm('Discard unsaved changes?'))) close() }
  async function save() {
    setBusy(true)
    fail('')
    try {
      const response = await fetch('/api/admin/drafts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save', note, ...(draft ? { token: draft.token } : {}), ...body(note) }) })
      const data = await response.json()
      if (!response.ok) throw Error(data.error || 'Could not save the draft')
      saved()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not save the draft')
      setBusy(false)
    }
  }
  return (
    <dialog className={x.editor} ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); cancel() }}>
      <form onSubmit={e => { e.preventDefault(); if (!busy) void save() }}>
        <header>
          <div><small>Scenario edition 3 / Draft</small><h2>{title}</h2></div>
          <button type="button" aria-label="Close editor" onClick={cancel}>×</button>
        </header>
        <div className={x.scroll}><div className={x.split}>
          <section>{children}</section>
          <aside>
            <h3>Before you save</h3>
            <p>A draft changes nothing that people see and no score. It waits on the Drafts page until it is approved, and then goes into the next build of this edition.</p>
            {draft?.status === 'approved' && <p className={x.warn}>This draft is approved. Saving it again takes the approval back.</p>}
            <label>Why this change<textarea required maxLength={2000} rows={4} value={note} onChange={e => setNote(e.target.value)} /></label>
          </aside>
        </div></div>
        <footer>
          {error && <p role="alert" className={x.warn}>{error}</p>}
          <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
          <button className={x.primary} type="submit" disabled={busy || draft?.stale}>{busy ? 'Saving…' : 'Save draft'}</button>
        </footer>
      </form>
    </dialog>
  )
}
