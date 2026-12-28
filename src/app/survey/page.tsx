'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AXES } from '@/lib/instrument'
import { fetchActiveQuestions, type Question } from '@/lib/questions'
import { nanoid } from 'nanoid'
import { seededShuffleSpaced } from '@/lib/shuffle'

// v2.1 response contract: 0 is a genuine "in between" answer that gets
// scored; null is an explicit "not sure" that is recorded but excluded
// from scoring. Missing keys mean the question wasn't answered yet.
type SurveyResponseValue = number | null

const RESPONSE_OPTIONS: { value: SurveyResponseValue; label: string; color: string }[] = [
  { value: -2, label: 'Strongly Disagree', color: 'bg-red-600' },
  { value: -1, label: 'Disagree', color: 'bg-red-400' },
  { value: 0, label: 'Neither / genuinely balanced', color: 'bg-gray-400' },
  { value: 1, label: 'Agree', color: 'bg-green-400' },
  { value: 2, label: 'Strongly Agree', color: 'bg-green-600' },
  { value: null, label: 'Not sure / need more information', color: 'bg-blue-300' },
]

// The 350-question evaluation is meant to be completable across several
// sittings, so progress is continuously saved on this device. The stored
// sessionId also seeds the question shuffle, which keeps the presented
// order stable across a resume.
const DRAFT_KEY = 'polyaxis-survey-draft-v1'

type SurveyDraft = {
  sessionId: string
  responses: Record<number, SurveyResponseValue>
  currentIndex: number
  bankVersion?: string
  /** Question ids shown on screen / passed over unanswered (for admin analytics). */
  viewedIds?: number[]
  finalSkips?: number[]
  skippedIds?: number[]
  /** Analytics row id; renewed when a draft is reset onto a new bank. */
  trackingId?: string
  savedAt: string
}

// Progress beacons let admins see skips and drop-off; they carry question
// ids only, never answer values.
const PROGRESS_SYNC_DELAY_MS = 5000

function sendProgress(payload: Record<string, unknown>) {
  try {
    void fetch('/api/survey/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      // Lets the final beacon survive the tab being closed
      keepalive: true
    }).catch(() => {})
  } catch {
    // tracking is best-effort
  }
}

function loadDraft(): SurveyDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as SurveyDraft
    if (!draft || typeof draft.sessionId !== 'string' || typeof draft.responses !== 'object') {
      return null
    }
    return draft
  } catch {
    return null
  }
}

/** Split "Technical sentence. In other words, plain sentence." for display. */
function splitQuestionText(text: string): { technical: string; plain: string | null } {
  const marker = text.indexOf('In other words,')
  if (marker === -1) return { technical: text, plain: null }
  return {
    technical: text.slice(0, marker).trim(),
    plain: text.slice(marker).trim()
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY)
  } catch {
    // storage unavailable - nothing to clear
  }
}

export default function SurveyPage() {
  const router = useRouter()
  // Restore an in-progress sitting if one exists; otherwise generate a
  // session ID once on mount for deterministic question randomization
  const [draft] = useState(loadDraft)
  const [sessionId] = useState(() => draft?.sessionId ?? nanoid(12))
  // Separate from sessionId (which seeds the shuffle) so a sitting restarted
  // on a new bank gets its own tracking row instead of rewriting the old one
  const [trackingId, setTrackingId] = useState(() => draft?.trackingId ?? draft?.sessionId ?? nanoid(12))
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [responses, setResponses] = useState<Record<number, SurveyResponseValue>>(() => draft?.responses ?? {})
  const [currentIndex, setCurrentIndex] = useState(() => draft?.currentIndex ?? 0)
  const [resumed] = useState(() => !!draft && Object.keys(draft.responses).length > 0)
  const [viewedIds, setViewedIds] = useState<number[]>(() => draft?.viewedIds ?? [])
  const [finalSkips, setFinalSkips] = useState<number[]>(() => draft?.finalSkips ?? [])
  const [skippedIds, setSkippedIds] = useState<number[]>(() => draft?.skippedIds ?? [])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const bankVersion = questions[0]?.bank_version

  // Persist progress after every answer so a reload or a later sitting
  // picks up exactly where this one left off. null ("not sure") answers
  // survive the JSON round-trip; the bank version is stored so a draft
  // from a retired bank is never resumed against a different one.
  useEffect(() => {
    if (loading) return
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
        sessionId,
        responses,
        currentIndex,
        bankVersion,
        viewedIds,
        skippedIds, finalSkips,
        trackingId,
        savedAt: new Date().toISOString()
      } satisfies SurveyDraft))
    } catch {
      // storage full/unavailable - the survey still works, just without resume
    }
  }, [sessionId, responses, currentIndex, bankVersion, viewedIds, skippedIds, finalSkips, trackingId, loading])

  // Fetch questions from database and randomize order per session
  useEffect(() => {
    async function loadQuestions() {
      setLoading(true)
      const data = await fetchActiveQuestions()
      // Sort by display_order first for consistency
      data.sort((a, b) => a.display_order - b.display_order)
      // Then shuffle using session ID as seed for per-user randomization,
      // spacing items so no two consecutive questions share an axis
      const shuffled = seededShuffleSpaced(data, sessionId, q => q.axis_id)

      // A resumed draft only applies to the bank it was answered on; a
      // draft from another bank version starts over.
      const activeBank = shuffled[0]?.bank_version
      if (draft?.bankVersion && activeBank && draft.bankVersion !== activeBank) {
        setResponses({})
        setCurrentIndex(0)
        setViewedIds([])
        setSkippedIds([])
        setFinalSkips([])
        setTrackingId(nanoid(12))
      }

      setQuestions(shuffled)
      setCurrentIndex(idx => Math.min(idx, Math.max(shuffled.length - 1, 0)))
      setLoading(false)
    }
    loadQuestions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const currentItem = questions[currentIndex]
  const answeredCount = Object.keys(responses).length + finalSkips.length
  const percent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0
  const isComplete = questions.length > 0 && answeredCount === questions.length

  // Record each question the moment it is shown
  useEffect(() => {
    if (!currentItem) return
    setViewedIds(prev => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]))
  }, [currentItem])

  // Debounced progress beacon, plus an immediate one when the tab is hidden
  // (the most reliable signal that someone is leaving mid-survey).
  const progressRef = useRef<Record<string, unknown> | null>(null)
  progressRef.current = questions.length > 0 && bankVersion && viewedIds.length > 0 ? {
    client_session_id: trackingId,
    bank_version: bankVersion,
    question_count: questions.length,
    answered_ids: Object.keys(responses).map(Number),
    not_sure_ids: Object.entries(responses).filter(([, v]) => v === null).map(([k]) => Number(k)),
    skipped_ids: skippedIds,
    viewed_ids: viewedIds,
    last_question_id: currentItem?.id ?? null
  } : null

  useEffect(() => {
    if (!progressRef.current) return
    const timer = setTimeout(() => {
      if (progressRef.current) sendProgress(progressRef.current)
    }, PROGRESS_SYNC_DELAY_MS)
    return () => clearTimeout(timer)
  }, [responses, skippedIds, viewedIds, currentIndex])

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden' && progressRef.current) sendProgress(progressRef.current)
    }
    document.addEventListener('visibilitychange', flush)
    return () => document.removeEventListener('visibilitychange', flush)
  }, [])

  // Moving off a question without answering it counts as a skip, whether
  // via Skip, Previous, or the quick-nav grid.
  const goTo = useCallback((index: number) => {
    if (currentItem && !(currentItem.id in responses) && index !== currentIndex) {
      setSkippedIds(prev => (prev.includes(currentItem.id) ? prev : [...prev, currentItem.id]))
    }
    setCurrentIndex(index)
  }, [currentItem, currentIndex, responses])

  const handleResponse = useCallback((value: SurveyResponseValue) => {
    if (!currentItem) return
    setFinalSkips(ids => ids.filter(id => id !== currentItem.id))
    setResponses(prev => ({ ...prev, [currentItem.id]: value }))
    if (currentIndex < questions.length - 1) {
      setTimeout(() => setCurrentIndex(currentIndex + 1), 150)
    }
  }, [currentIndex, currentItem, questions.length])

  const handlePrevious = useCallback(() => {
    if (currentIndex > 0) {
      goTo(currentIndex - 1)
    }
  }, [currentIndex, goTo])

  const handleSkip = useCallback(() => {
    if (!currentItem) return
    const id = currentItem.id
    setResponses(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setSkippedIds(ids => ids.includes(id) ? ids : [...ids,id])
    setFinalSkips(ids => ids.includes(id) ? ids : [...ids,id])
    setCurrentIndex(Math.min(currentIndex + 1, questions.length - 1))
  }, [currentIndex, currentItem, questions.length])

  const handleSubmit = useCallback(async () => {
    if (!isComplete) return

    setIsSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/survey/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          responses, skipped_ids: finalSkips,
          // The order questions were actually presented in, for
          // randomization analysis and reproducibility
          question_order: questions.map(q => q.id),
          bank_version: questions[0]?.bank_version,
          client_session_id: trackingId
        }),
      })

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}))
        throw new Error(errorPayload.error || 'Failed to save results')
      }

      const payload = await response.json()
      const resultSessionId = payload.sessionId || sessionId

      // Submission succeeded: this sitting is finished
      clearDraft()

      // Navigate to results
      router.push(`/results/${resultSessionId}`)
    } catch (err) {
      console.error('Error saving results:', err)
      const errorMessage = err instanceof Error ? err.message : 'Failed to save results. Please try again.'
      setError(errorMessage)
      setIsSubmitting(false)
    }
  }, [isComplete, responses, questions, router, finalSkips, sessionId, trackingId])

  // Loading state
  if (loading) {
    return (
      <main className="instrument-page min-h-screen bg-gray-100 py-8 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading survey...</p>
        </div>
      </main>
    )
  }

  // No questions loaded
  if (questions.length === 0) {
    return (
      <main className="instrument-page min-h-screen bg-gray-100 py-8 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-gray-600">No questions available. Please check back later.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="instrument-page min-h-screen bg-gray-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Polyaxis Evaluation</h1>
          <p className="text-gray-600">Answer honestly — there are no right or wrong answers.</p>
          <p className="text-gray-400 text-sm mt-1">
            Progress is saved on this device, so you can finish in more than one sitting.
          </p>
          <p className="text-gray-500 text-sm mt-2 max-w-xl mx-auto">
            Choose <span className="font-medium">&ldquo;Neither / genuinely balanced&rdquo;</span> when
            you understand the question and your view falls between the two sides. Choose{' '}
            <span className="font-medium">&ldquo;Not sure / need more information&rdquo;</span> when you
            would need more facts or don&apos;t understand the issue well enough to decide.
          </p>
          {resumed && (
            <p className="text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 inline-block mt-2">
              Welcome back — your earlier answers were restored.
            </p>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Progress</span>
            <span>{answeredCount} / {questions.length}</span>
          </div>
          <div className="w-full bg-gray-300 rounded-full h-3 overflow-hidden">
            <div 
              className="bg-blue-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Question Card */}
        {currentItem && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6 animate-fade-in" key={currentItem.id}>
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm font-medium text-gray-500">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded">
                {currentItem.axis_id}
              </span>
            </div>
            
            {(() => {
              const { technical, plain } = splitQuestionText(currentItem.text)
              return (
                <div className="mb-6">
                  <p className="text-lg text-gray-800 leading-relaxed">{technical}</p>
                  {plain && (
                    <p className="text-base text-gray-600 leading-relaxed mt-2">{plain}</p>
                  )}
                </div>
              )
            })()}

            {/* Assumption / factual premise (kept visible, never a tooltip) */}
            {currentItem.educational_content && (
              <div className="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <svg className="w-5 h-5 text-slate-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {currentItem.educational_content}
                  </div>
                </div>
              </div>
            )}

            {/* Response Buttons */}
            <div className="space-y-3">
              {RESPONSE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => handleResponse(opt.value)}
                  className={`w-full py-3 px-4 rounded-lg border-2 transition-all text-left flex items-center gap-3 ${
                    responses[currentItem.id] === opt.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${opt.color}`} />
                  <span className="font-medium">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between items-center">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ← Previous
          </button>

          <div className="flex gap-2">
            {currentItem && !finalSkips.includes(currentItem.id) && (
              <button
                onClick={handleSkip}
                disabled={isSubmitting}
                className="px-4 py-2 text-gray-500 hover:text-gray-700"
              >
                Skip
              </button>
            )}
            
            {isComplete && (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !Object.values(responses).some(value => typeof value === "number")}
                className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Saving...' : 'See Results →'}
              </button>
            )}
          </div>
        </div>

        {/* Remaining count */}
        <p className="text-center text-sm text-gray-500 mt-6">
          {questions.length - answeredCount} questions remaining · {finalSkips.length} skipped (amber)
          {isComplete && !Object.values(responses).some(value => typeof value === "number") && " · Choose at least one scored answer to see results."}
        </p>

        {/* Error message */}
        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Quick navigation */}
        <div className="mt-8 flex flex-wrap gap-1 justify-center">
          {questions.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => goTo(idx)}
              className={`w-6 h-6 text-xs rounded ${
                finalSkips.includes(item.id) ? "bg-amber-200 text-amber-950" : responses[item.id] === null
                  ? 'bg-sky-300 text-sky-900'
                  : responses[item.id] !== undefined
                  ? 'bg-blue-500 text-white'
                  : idx === currentIndex
                  ? 'bg-blue-200 text-blue-800'
                  : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
              }`}
              title={`Question ${idx + 1}${finalSkips.includes(item.id) ? " - skipped" : responses[item.id] === null ? ' — not sure' : ''}`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
