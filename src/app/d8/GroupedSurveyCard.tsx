import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { choicesFor, ticked, type Answer, type Answers, type Question } from '@/lib/d8/bank'
import { plain } from '@/lib/d8/labels'
import { surveyChoices } from './genome-map'
import { same } from '@/lib/d8/closed'
import { secondCase, type Grid, type Screen } from './survey-path'
import type { Interaction } from './survey-recovery'
import { splitHelp } from './card-help'

export function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}</>
}

/** A fact of the case, set apart from the question but at its size. */
export function Given({ text }: { text: string }) {
  return text ? <span className="d8s-given">{' '}<Rich text={text} /></span> : null
}

function optionLabel(q: Question, code: string) {
  if (code === 'unsure') return 'Not sure'
  if (code === 'skip') return 'Skip'
  return q.options[code] ?? code
}

function chosenLabel(q: Question, value: Answer) {
  return (Array.isArray(value) ? value : [value]).map(code => plain(optionLabel(q, code))).join(', ')
}

const passes = ['unsure', 'skip']

type Row = {
  slot: string
  label: string
  q: Question
  choices: string[]
  value: Answer | undefined
  given: string
  help?: string
  labels?: Grid['options']
}

function RowChoices({ row, onAnswer, compact = false, descriptive = false }: {
  row: Row
  onAnswer: (value: Answer) => void
  compact?: boolean
  descriptive?: boolean
}) {
  const { q, choices, value, labels } = row
  const label = (code: string) => labels?.[code] ?? optionLabel(q, code)
  const selected = (code: string) => Array.isArray(value) ? value.includes(code) : value === code
  const toggle = (code: string) => {
    if (!q.multi || passes.includes(code)) { onAnswer(code); return }
    const before = Array.isArray(value) ? value : []
    const after = ticked(q, before, code)
    if (after.length) onAnswer(after)
  }

  if (compact && choices.length > 5 && !q.multi) {
    return <select className="d8s-group-select" aria-label={plain(row.label)} value={typeof value === 'string' ? value : ''}
      onChange={e => toggle(e.target.value)}>
      <option value="" disabled>Choose an answer</option>
      {[...choices, ...passes].map(c => <option key={c} value={c}>{plain(label(c))}</option>)}
    </select>
  }

  return <>
    {q.multi && <p className="d8s-note">Select all that apply.</p>}
    <div className={'d8s-group-choices' + (descriptive ? ' d8s-group-descriptive' : '')}>
      {choices.map(code => <button key={code} type="button" aria-pressed={selected(code)} onClick={() => toggle(code)}>
        <Rich text={label(code)} />
      </button>)}
    </div>
    <div className="d8s-group-passes">
      {passes.map(code => <button key={code} type="button" aria-pressed={selected(code)} onClick={() => toggle(code)}>{label(code)}</button>)}
    </div>
  </>
}

export default function GroupedSurveyCard({ screen, heading, describedBy, questions, edition, used, disabled, onAnswer }: {
  screen: Exclude<Screen, { kind: 'single' }>
  heading: RefObject<HTMLHeadingElement>
  /** The earlier answers shown above the card, read out with its heading. */
  describedBy?: string
  questions: Record<string, Question>
  edition?: string
  used: Answers
  disabled: boolean
  onAnswer: (answers: Answers, interaction?: Interaction) => void
}) {
  const id = useId()
  const secondLegend = useRef<HTMLLegendElement>(null)
  const [progressed, setProgressed] = useState(false)
  const [forAll, setForAll] = useState('')
  const [earlierSecond, setEarlierSecond] = useState<Answer>()
  const grid = screen.kind === 'grid' ? screen.grid : undefined
  const rows: Row[] = screen.slots.map(slot => {
    const q = questions[slot]
    const def = grid?.rows.find(r => r.slot === slot)
    const choices = choicesFor(slot, used, edition)
    const orderedChoices = grid ? [
      ...Object.keys(grid.options).filter(c => choices.includes(c)),
      ...choices.filter(c => !Object.prototype.hasOwnProperty.call(grid.options, c)),
    ] : surveyChoices(slot, choices, edition)
    return { slot, q, choices: orderedChoices, label: def?.label ?? q.stem,
      ...splitHelp(def?.help ?? q.help, edition, 'slots', slot), labels: grid?.rowOptions ? undefined : grid?.options, value: used[slot] }
  })
  const previousSecond = useRef(false)

  const first = screen.kind === 'pair' ? rows[screen.rule ? 1 : 0] : undefined
  const second = screen.kind === 'pair' ? rows[rows.length - 1] : undefined
  const rule = screen.kind === 'pair' && screen.rule ? rows[0] : undefined
  const showSecond = (!rule || rule.value !== undefined) && first?.value !== undefined

  useLayoutEffect(() => {
    if (progressed && showSecond && !previousSecond.current) {
      secondLegend.current?.focus({ preventScroll: true })
      secondLegend.current?.scrollIntoView({ block: 'nearest' })
    }
    previousSecond.current = showSecond
  }, [progressed, showSecond])

  const commitRow = (row: Row, value: Answer) => {
    setProgressed(true)
    const changedFirst = showSecond && row === first && !same(value, first.value)
    if (changedFirst && second?.value !== undefined) setEarlierSecond(second.value)
    onAnswer({ [row.slot]: value }, changedFirst ? 'edit-first' : undefined)
  }

  const controls = (row: Row, compact = false) =>
    <RowChoices row={row} compact={compact} descriptive={!compact || !!grid?.rowOptions} onAnswer={value => commitRow(row, value)} />

  if (screen.kind === 'grid' && grid) {
    const shared = splitHelp(grid.help, edition, 'grids', grid.id)
    const firstFilled = rows.find(row => row.q.multi && Array.isArray(row.value))
    const common = Object.keys(grid.options).filter(code => rows.every(row => row.choices.includes(code)))
    const chosenForAll = common.includes(forAll) ? forAll : ''
    const apply = (value: Answer) => {
      onAnswer(Object.fromEntries(rows.map(row => [row.slot, value])), 'same-for-all')
    }
    return <div data-survey-card="grid" className="d8s-grouped">
      <h2 className="d8s-stem" tabIndex={-1} ref={heading} aria-describedby={describedBy}>{grid.stem}<Given text={shared.given} /></h2>
      {shared.help && <p className="d8s-help"><Rich text={shared.help} /></p>}
      {rows.length > 1 && grid.sameForAll !== false && !disabled && (
        rows.every(r => r.q.multi) ? (
          <button type="button" className="d8s-quiet d8s-group-all" disabled={!firstFilled} onClick={() => {
            if (firstFilled?.value) apply(firstFilled.value)
          }}>Same for all{firstFilled ? ' · ' + firstFilled.label : ''}</button>
        ) : rows.every(r => !r.q.multi) && common.length > 0 && (
          // Arrow keys change a closed menu straight away, so the menu only picks an answer. The button applies it.
          <div className="d8s-group-all">
            <label>
              <span>Same for all</span>
              <select className="d8s-group-select" value={chosenForAll} onChange={e => setForAll(e.target.value)}>
                <option value="" disabled>Choose an answer for every row</option>
                {common.map(code => <option key={code} value={code}>{grid.options[code]}</option>)}
              </select>
            </label>
            <button type="button" className="d8s-quiet" disabled={!chosenForAll} onClick={() => apply(chosenForAll)}>Apply to every row</button>
          </div>
        )
      )}
      <div className="d8s-group-rows">
        {rows.map(row => <fieldset key={row.slot} disabled={disabled} className="d8s-group-row">
          <legend><Rich text={row.label} /></legend>
          {row.given && grid.rows.find(r => r.slot === row.slot)?.help && <p className="d8s-given d8s-given-row"><Rich text={row.given} /></p>}
          {row.help && grid.rows.find(r => r.slot === row.slot)?.help && <p className="d8s-note"><Rich text={row.help} /></p>}
          {controls(row, true)}
        </fieldset>)}
      </div>
    </div>
  }

  if (screen.kind !== 'pair' || !first || !second) return null
  const value = first.value
  const sameAnswer = value !== undefined && (Array.isArray(value) ? value : [value]).every(c => second.choices.includes(c))
  const { intro, prompt } = secondCase(screen.pair, first.q)

  return <div data-survey-card="pair" className="d8s-grouped">
    <h2 ref={heading} tabIndex={-1} aria-describedby={describedBy} className="d8s-pair-title">Compare the cases</h2>
    {rule && <fieldset disabled={disabled} className="d8s-group-row">
      <legend className="d8s-stem"><span className="d8s-group-label">General rule</span>{rule.q.lead && <span className="d8s-lead"><Rich text={rule.q.lead} /></span>}<Rich text={rule.label} /><Given text={rule.given} /></legend>
      {rule.help && <p className="d8s-help"><Rich text={rule.help} /></p>}
      {controls(rule)}
    </fieldset>}
    {(!rule || rule.value !== undefined) && <fieldset disabled={disabled} className="d8s-group-row">
      <legend className="d8s-stem"><span className="d8s-group-label">First case</span>{first.q.lead && <span className="d8s-lead"><Rich text={first.q.lead} /></span>}<Rich text={first.label} /><Given text={first.given} /></legend>
      {first.help && <p className="d8s-help"><Rich text={first.help} /></p>}
      {controls(first)}
    </fieldset>}
    {showSecond && value !== undefined && <fieldset disabled={disabled} className="d8s-group-row" aria-describedby={id}>
      <legend className="d8s-stem" ref={secondLegend} tabIndex={-1}><span className="d8s-group-label">Second case</span><Rich text={intro} /></legend>
      <p id={id} className="d8s-group-switch"><b>Your first answer</b> · {chosenLabel(first.q, value)}</p>
      {prompt && <p className="d8s-group-prompt d8s-stem"><Rich text={prompt} />{second.given !== first.given && <Given text={second.given} />}</p>}
      {second.help && second.help !== first.help && <p className="d8s-help"><Rich text={second.help} /></p>}
      <p className="d8s-note d8s-group-again" role="status">{second.value === undefined && earlierSecond !== undefined &&
        'You changed your first answer, so please answer this case again. You chose “' + chosenLabel(second.q, earlierSecond) + '” before.'}</p>
      {sameAnswer && <button type="button" className="d8s-quiet d8s-same-answer"
        onClick={() => onAnswer({ [second.slot]: value }, 'same-answer')}>Same answer</button>}
      {controls(second)}
    </fieldset>}
  </div>
}
