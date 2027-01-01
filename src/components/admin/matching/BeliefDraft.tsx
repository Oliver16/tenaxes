'use client'
import { useState } from 'react'
import type { ShownDraft } from '@/lib/admin/drafts'
import type { BeliefValue, ProfileView, QuestionList } from '@/lib/admin/matching-map'
import { bare, formatLine, parseLine, roleNames, type Term } from '@/lib/admin/rule-lines'
import x from '../author.module.css'
import { Editor } from './Editor'
import m from './matching.module.css'
import { useAdminData } from './shared'

type Question = QuestionList['questions'][number]
/** A line keeps its own text until one of its answers is changed, so saving never rewrites a line that was left alone. */
type Line = { text: string; terms: Term[]; touched?: boolean }
const marks = { '': 'Not read', given: 'Ticked', alone: 'The only box ticked', empty: 'Left empty' }

function Picker({ questions, pick, cancel }: { questions: Question[]; pick: (q: Question) => void; cancel: () => void }) {
  const [find, setFind] = useState('')
  const words = find.trim().toLowerCase().split(/\s+/)
  const found = find.trim() ? questions.filter(q => words.every(w => (q.slot + ' ' + q.text).toLowerCase().includes(w))) : []
  return (
    <div className={m.term}>
      <label>Find a question<input type="search" autoFocus value={find} placeholder="Question text or ID" onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} /></label>
      <div className={m.pick}>{found.slice(0, 30).map(q => <button type="button" key={q.slot} onClick={() => pick(q)}>{q.text} <span>{q.slot}{q.unscored === 'unread' ? ' · no rule reads it yet' : ''}</span></button>)}</div>
      {find.trim() && <p>{found.length ? found.length + ' found' : 'No question matches.'}</p>}
      <button type="button" className={m.small} onClick={cancel}>Cancel</button>
    </div>
  )
}

function LineEditor({ line, number, questions, change, remove }: { line: Line; number: number; questions: Map<string, Question>; change: (l: Line) => void; remove: () => void }) {
  const [adding, setAdding] = useState(!line.terms.length)
  const put = (terms: Term[]) => change({ text: '', terms, touched: true })
  const term = (i: number, t: Term) => put(line.terms.map((old, n) => (n === i ? t : old)))
  return (
    <div className={m.line}>
      {line.terms.map((t, i) => {
        const q = questions.get(t.slot)
        if (!q) return null
        return (
          <div className={m.term} key={i}>
            {i > 0 && <p>and also</p>}
            <b style={{ fontSize: 14, fontWeight: 600 }}>{q.text}</b> <span>{q.slot}</span>
            {q.answers.map(a => {
              const raw = t.codes.find(c => bare(c) === a.code)
              if (!q.multi) return <label className={x.toggle} key={a.code} style={{ marginTop: 8 }}><input type="checkbox" checked={!!raw} onChange={e => term(i, { ...t, codes: e.target.checked ? [...t.codes, a.code] : t.codes.filter(c => c !== raw) })} />{a.label}</label>
              const mark = !raw ? '' : raw[0] === '~' ? 'empty' : raw.endsWith('!') ? 'alone' : 'given'
              return <label key={a.code}>{a.label}<select value={mark} onChange={e => {
                const to = e.target.value, rest = t.codes.filter(c => c !== raw)
                term(i, { ...t, codes: to ? [...rest, to === 'empty' ? '~' + a.code : to === 'alone' ? a.code + '!' : a.code] : rest })
              }}>{Object.entries(marks).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            })}
            <p>{t.not ? 'Met by any answer except the marked ones, or by no answer.' : 'Any one of the marked answers will do.'} {line.terms.length > 1 && <button type="button" className={x.link} onClick={() => put(line.terms.filter((_, n) => n !== i))}>Remove this question</button>}</p>
          </div>
        )
      })}
      {adding ? <Picker questions={[...questions.values()]} cancel={() => (line.terms.length ? setAdding(false) : remove())} pick={q => { put([...line.terms, { slot: q.slot, codes: [] }]); setAdding(false) }} />
        : <div className={m.row}><button type="button" className={m.small} onClick={() => setAdding(true)}>+ Also needs</button><button type="button" className={m.small} aria-label={'Remove line ' + number} onClick={remove}>Remove line</button></div>}
    </div>
  )
}

export function BeliefDraft(props: { profile: ProfileView; belief: ProfileView['beliefs'][number]; draft?: ShownDraft; close: () => void; saved: () => void }) {
  const { data, error } = useAdminData<QuestionList>('/api/admin/matching?view=questions')
  if (!data) return error ? <p role="alert">{error}</p> : null
  return <Form {...props} list={data.questions} />
}

function Form({ profile, belief, draft, close, saved, list }: Parameters<typeof BeliefDraft>[0] & { list: Question[] }) {
  const [questions] = useState(() => new Map(list.map(q => [q.slot, q])))
  const asked = (slot: string) => { const q = questions.get(slot); return q && { ids: q.answers.map(a => a.code), multi: q.multi } }
  const start = (draft?.value ?? belief.value) as BeliefValue
  const read = (lines: string[]): Line[] => lines.map(text => { try { return { text, terms: parseLine(text, asked) } } catch { return { text, terms: [] } } })
  const [claim, setClaim] = useState(start.claim)
  const [role, setRole] = useState(start.role)
  const [separate, setSeparate] = useState(!!belief.value.shared && !start.shared)
  const [sides, setSides] = useState(() => ({ support: read(start.support), oppose: read(start.oppose) }))
  const text = (l: Line) => (l.touched ? formatLine(l.terms.filter(t => t.codes.length), asked) : l.text)
  const value: BeliefValue = { claim, role, support: sides.support.map(text).filter(Boolean), oppose: sides.oppose.map(text).filter(Boolean), shared: separate ? null : belief.value.shared }
  return (
    <Editor title={'Edit belief of ' + profile.name} draft={draft} dirty={JSON.stringify(value) !== JSON.stringify(start)} close={close} saved={saved}
      body={() => ({ kind: 'belief', profile: profile.id, item: belief.id, seen: belief.value, value })}>
      <h3>Belief</h3>
      <label>Sentence<textarea required maxLength={400} rows={2} value={claim} onChange={e => setClaim(e.target.value)} /></label>
      <label>Role in {profile.name}<select value={role} onChange={e => setRole(e.target.value as BeliefValue['role'])}>{Object.entries(roleNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      {belief.value.shared && belief.sharedWith.length > 0 && <fieldset>
        <legend>Where the sentence and answers apply</legend>
        <p>{profile.name} shares this belief with {belief.sharedWith.join(', ')}. The role is always for {profile.name} only.</p>
        {([[false, 'Change it for all of them'], [true, 'Give ' + profile.name + ' its own copy']] as const).map(([own, name]) => (
          <label className={x.toggle} key={name} style={{ marginTop: 8 }}><input type="radio" name="scope" checked={separate === own} onChange={() => setSeparate(own)} style={{ width: 'auto', margin: 0 }} />{name}</label>
        ))}
      </fieldset>}
      {(['support', 'oppose'] as const).map(side => (
        <fieldset key={side}>
          <legend>{side === 'support' ? 'Counts for it' : 'Counts against it'}</legend>
          <p>Each box is one way on its own. Questions inside a box are needed together.</p>
          {sides[side].map((line, i) => <LineEditor key={i} line={line} number={i + 1} questions={questions}
            change={l => setSides({ ...sides, [side]: sides[side].map((old, n) => (n === i ? l : old)) })} remove={() => setSides({ ...sides, [side]: sides[side].filter((_, n) => n !== i) })} />)}
          <div className={m.row}><button type="button" className={m.small} onClick={() => setSides({ ...sides, [side]: [...sides[side], { text: '', terms: [], touched: true }] })}>+ Add a way</button></div>
        </fieldset>
      ))}
    </Editor>
  )
}
