'use client'
import { useState } from 'react'
import type { ShownDraft } from '@/lib/admin/drafts'
import type { QuestionValue, QuestionView } from '@/lib/admin/matching-map'
import x from '../author.module.css'
import { Editor } from './Editor'
import m from './matching.module.css'

const codeFor = (label: string, taken: string[]) => {
  const base = label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24).replace(/_+$/, '') || 'answer'
  let code = base
  for (let n = 2; taken.includes(code); n++) code = base + '_' + n
  return code
}

export function QuestionDraft({ question: q, draft, close, saved }: { question: QuestionView; draft?: ShownDraft; close: () => void; saved: () => void }) {
  const start = (draft?.value ?? q.value) as QuestionValue
  const [value, set] = useState(start)
  const [earlier, setEarlier] = useState<string>(draft?.old_answers ?? '')
  const known = q.value.answers.map(a => a.code)
  const readers = (code: string) => new Set(q.effects.find(e => e.code === code)?.groups.flatMap(g => g.profiles.map(p => p.id))).size
  const area = (label: string, text: string, change: (s: string) => void, hint?: string, required = false) => (
    <label>{label}{hint && <> <span>{hint}</span></>}<textarea rows={2} required={required} value={text} onChange={e => change(e.target.value)} /></label>
  )
  const setAnswer = (i: number, label: string) => set({ ...value, answers: value.answers.map((a, n) => n !== i ? a
    : { label, code: known.includes(a.code) ? a.code : codeFor(label, value.answers.filter((_, k) => k !== i).map(b => b.code).concat(known)) }) })
  const add = () => {
    // "Something else" and "None of these" stay at the end.
    let at = value.answers.length
    while (at > 0 && (value.answers[at - 1].code === 'other' || q.exclusive.includes(value.answers[at - 1].code))) at--
    set({ ...value, answers: value.answers.toSpliced(at, 0, { code: codeFor('', value.answers.map(a => a.code)), label: '' }) })
  }
  const gone = q.value.answers.filter(a => !value.answers.some(b => b.code === a.code))
  return (
    <Editor title="Edit question" draft={draft} dirty={JSON.stringify(value) !== JSON.stringify(start)} close={close} saved={saved}
      body={() => ({ kind: 'question', item: q.slot, seen: q.value, value, old_answers: earlier || undefined })}>
      <h3>Wording</h3>
      {area('Setup', value.setup, setup => set({ ...value, setup }), 'Optional')}
      {area('Question', value.prompt, prompt => set({ ...value, prompt, second: value.second && value.second.prompt === value.prompt ? { ...value.second, prompt } : value.second }), undefined, true)}
      {area('Help', value.help, help => set({ ...value, help }), 'Optional')}
      {value.grid && <>
        {area('Row label', value.grid.row, row => set({ ...value, grid: { ...value.grid!, row } }), 'What people see, as one row of a card', true)}
        {area('Heading of the card', value.grid.heading, heading => set({ ...value, grid: { ...value.grid!, heading } }), 'A change applies to all ' + q.rows + ' rows', true)}
      </>}
      {value.second && <>
        {area('Setup when it comes second', value.second.setup, setup => set({ ...value, second: { ...value.second!, setup } }), 'Shown when its partner was asked first')}
        {value.second.prompt !== value.prompt && area('Question when it comes second', value.second.prompt, prompt => set({ ...value, second: { ...value.second!, prompt } }), undefined, true)}
      </>}
      <fieldset>
        <legend>Answers</legend>
        {(value.grid || value.second) && <p>{value.grid ? 'Every row of the card has the same answers' : 'Both halves of the pair have the same answers'}. Adding or removing one needs the same draft for the others, approved together.</p>}
        {value.answers.map((a, i) => (
          <div className={m.answerRow} key={i}>
            <textarea rows={1} aria-label={'Answer ' + (i + 1)} required value={a.label} onChange={e => setAnswer(i, e.target.value.replaceAll('\n', ' '))} />
            <button type="button" className={m.small} disabled={value.answers.length < 3} aria-label={'Remove answer ' + (i + 1)} onClick={() => set({ ...value, answers: value.answers.filter((_, n) => n !== i) })}>Remove</button>
            <small>{a.code} · {known.includes(a.code) ? (readers(a.code) === 1 ? '1 profile or stance reads it' : readers(a.code) + ' profiles and stances read it') : 'new, and no rule reads it yet'}</small>
          </div>
        ))}
        <div className={m.row}><button type="button" className={m.small} onClick={add}>+ Add answer</button></div>
        {gone.some(a => readers(a.code)) && <p className={x.warn}>Rules read {gone.filter(a => readers(a.code)).map(a => '“' + a.label + '”').join(', ')}. The change cannot be applied until drafts for those beliefs stop reading it.</p>}
      </fieldset>
      <fieldset>
        <legend>Answers people gave before this change</legend>
        <p>An earlier answer may stand only if the person would be saying the same thing to the same question.</p>
        {([['keep', 'They still count. The meaning is the same'], ['ask_again', 'Ask those people again']] as const).map(([id, name]) => (
          <label className={x.toggle} key={id} style={{ marginTop: 8 }}><input type="radio" name="earlier" required checked={earlier === id} onChange={() => setEarlier(id)} style={{ width: 'auto', margin: 0 }} />{name}</label>
        ))}
      </fieldset>
    </Editor>
  )
}
