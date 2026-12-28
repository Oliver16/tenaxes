'use client'

import { useMemo, useState, type FormEvent } from 'react'
import type { AIQuestionDisplayEvidence, Rating, PersonalizedAnalysis } from '@/lib/ai-analysis/types'

type Clarification = PersonalizedAnalysis['clarifying_questions'][number]

const MAX_ANSWER_LENGTH = 1000

export function ClarificationForm({
  questions, evidence, previous,
  submitting,
  canGenerate,
  remainingGenerations,
  contextMaxLength,
  onRefine
}: {
  questions: Clarification[]
  evidence: AIQuestionDisplayEvidence[]
  previous: Rating[]
  submitting: boolean
  canGenerate: boolean
  remainingGenerations: number
  contextMaxLength: number
  onRefine: (values: {
    generalContext: string
    ratings: Rating[]
    clarificationAnswers: Array<{ clarification_id: string; answer: string }>
  }) => Promise<void> | void
}) {
  const [choices, choose] = useState<Record<number,string>>({})
  const ratings = Object.entries(choices).filter(([,value])=>value !== '').map(([id,value])=>({id:Number(id),value:Number(value)}))
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [generalContext, setGeneralContext] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)

  const answered = useMemo(
    () => questions
      .map(question => ({
        clarification_id: question.clarification_id,
        answer: (answers[question.clarification_id] ?? '').trim()
      }))
      .filter(answer => answer.answer.length > 0),
    [answers, questions]
  )
  const hasInput = ratings.length > 0 || answered.length > 0 || generalContext.trim().length > 0

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasInput || !acknowledged || submitting || !canGenerate) return
    void onRefine({
      generalContext: generalContext.trim(),
      ratings, clarificationAnswers: answered
    })
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-violet-200 bg-violet-50/40 p-5">
      <div>
        <h2 className="sr-only">Clarify or add context</h2>
        <p className="mt-1 text-sm leading-relaxed text-gray-600">
          {questions.length > 0 ? 'Answer any subset, or add other relevant context. ' : 'Add relevant context that the questionnaire could not capture. '}
          Text guides the interpretation. Choosing a new rating replaces that statement’s answer in this version using its original scoring weights. Your saved survey stays unchanged.
        </p>
      </div>

      <div className="mt-5 space-y-5">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-950">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={event => setAcknowledged(event.target.checked)}
            disabled={submitting || !canGenerate}
            className="mt-0.5 h-4 w-4 rounded border-blue-300 text-violet-700 focus:ring-violet-500"
          />
          <span>
            I understand that any optional context and clarification answers retained with this saved analysis,
            plus my additions below, will be sent again to the configured AI provider. Retained text is not displayed here.
          </span>
        </label>

        {questions.map((question, index) => {
          const value = answers[question.clarification_id] ?? ''
          const id = Number(question.clarification_id.slice(5))
          const item = evidence.find(q=>q.question_id===id)
          const earlier = previous.find(r=>r.id===id)
          const inputId = `clarification-${question.clarification_id}`
          return (
            <details key={question.clarification_id} className="rounded-lg border border-violet-100 bg-white p-4">
              <summary className="cursor-pointer text-sm font-semibold leading-relaxed text-gray-900">
                {index + 1}. {question.question}
                {(value.trim() || choices[id]) && <span className="ml-2 text-xs text-teal-700">Answered</span>}
              </summary>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                <span className="font-semibold text-gray-600">Why it matters:</span> {question.why_it_matters}
              </p>
              {item && <label className="mt-3 block rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                <strong>{item.primary_axis_name} · #{id}</strong>
                <span className="my-1 block">{item.text}</span>
                <select className="mt-2 w-full rounded border p-2" disabled={submitting || !canGenerate}
                  value={choices[id] ?? ''} onChange={e=>choose(prev=>({...prev,[id]:e.target.value}))}>
                  <option value="">Keep current answer ({earlier?.value ?? item.response_label.replace(/_/g,' ')})</option>
                  {['Strongly disagree','Disagree','Neutral','Agree','Strongly agree'].map((name,i)=>
                    <option key={name} value={i-2}>{i-2} · {name}</option>)}
                </select>
              </label>}
              <textarea
                aria-label={question.question}
                id={inputId}
                value={value}
                onChange={event => setAnswers(current => ({
                  ...current,
                  [question.clarification_id]: event.target.value
                }))}
                maxLength={MAX_ANSWER_LENGTH}
                rows={3}
                disabled={submitting || !canGenerate}
                placeholder="Optional response"
                className="mt-3 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-gray-100"
              />
              <p className="mt-1 text-right text-xs tabular-nums text-gray-500" aria-live="polite">
                {value.length}/{MAX_ANSWER_LENGTH}
              </p>
            </details>
          )
        })}

        <div>
          <label htmlFor="refinement-general-context" className="block text-sm font-semibold text-gray-800">
            Other relevant context <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <textarea
            id="refinement-general-context"
            value={generalContext}
            onChange={event => setGeneralContext(event.target.value)}
            maxLength={contextMaxLength}
            rows={3}
            disabled={submitting || !canGenerate}
            placeholder="Add a factual assumption or general rule that the questionnaire could not capture."
            className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-gray-100"
          />
          <div className="mt-1 flex items-start justify-between gap-3 text-xs text-gray-500">
            <span>Avoid names and identifying details. This context may be reflected indirectly in the report.</span>
            <span className="shrink-0 tabular-nums" aria-live="polite">{generalContext.length}/{contextMaxLength}</span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!hasInput || !acknowledged || submitting || !canGenerate}
          className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-300"
        >
          {submitting ? 'Refining analysis\u2026' : 'Update analysis'}
        </button>
        <span className="text-xs text-gray-500">
          {canGenerate
            ? `${remainingGenerations} generation${remainingGenerations === 1 ? '' : 's'} remaining`
            : 'The generation limit has been reached.'}
        </span>
      </div>
    </form>
  )
}
