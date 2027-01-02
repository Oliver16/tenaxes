'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useAuth } from '@/contexts/AuthContext'

type AuthMode = 'login' | 'register' | 'reset'

interface AuthModalProps {
  onClose: () => void
  defaultMode: Exclude<AuthMode, 'reset'>
  opener: HTMLElement | null
  fallbackFocus: HTMLElement | null
}

const titles = {
  login: 'Sign In',
  register: 'Create Account',
  reset: 'Reset Password',
}

const inputClass = 'mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm'

export default function AuthModal({ onClose, defaultMode, opener, fallbackFocus }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(defaultMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const fieldId = useId()
  const { user, signIn, signUp, requestPasswordReset } = useAuth()

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    return () => {
      modal?.close()
      if (opener?.isConnected && opener.getClientRects().length) {
        opener.focus()
      } else {
        fallbackFocus?.focus()
      }
    }
  }, [opener, fallbackFocus])

  useEffect(() => {
    emailInput.current?.focus()
  }, [mode])

  // A page whose session ended still knows its user, so close only on a new sign-in.
  const openedAs = useRef(user)
  useEffect(() => {
    if (user && user !== openedAs.current) onClose()
  }, [user, onClose])

  function trapTab(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'))
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (loading) return
    setError(null)
    setMessage(null)

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'reset') {
        const { error: resetError } = await requestPasswordReset(email)
        if (resetError) {
          setError('Could not send the reset email. Please try again.')
        } else {
          setMessage('If an account uses that email, you’ll receive a link to reset your password.')
        }
        return
      }

      // The header and both inline actions must drain the guest save queue first.
      if (location.pathname === '/d8/survey') {
        const detail: { ready?: Promise<string> } = {}
        window.dispatchEvent(new CustomEvent('d8-before-auth', { detail }))
        const problem = await detail.ready
        if (problem || problem === undefined) {
          setError(problem || 'Wait for your survey to load, then try again.')
          return
        }
      }
      if (mode === 'register') {
        const path = location.pathname
        const target = path === '/d8/survey' ? 'survey' : path.match(/^\/d8\/results\/([a-f0-9-]{36})$/)?.[1]
        document.cookie = 'd8-return=' + (target || '') + '; Path=/auth/callback; SameSite=Lax; Max-Age=' + (target ? 3600 : 0) + (location.protocol === 'https:' ? '; Secure' : '')
        const { error: signUpError } = await signUp(email, password)
        if (signUpError) {
          setError(signUpError.message)
        } else {
          setMessage(target ? 'Confirm your email, then return to this browser and sign in to finish saving. Your guest record stays here until you confirm the transfer.' : 'Check your email to confirm your account.')
          setEmail('')
          setPassword('')
          setConfirmPassword('')
        }
        return
      }

      const { error: signInError } = await signIn(email, password)
      if (signInError) setError(signInError.message)
      else onClose()
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function switchMode(next: AuthMode) {
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setError(null)
    setMessage(null)
  }

  return (
    <dialog
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={fieldId + '-title'}
      className="paper auth-backdrop fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center overflow-y-auto p-4 open:flex"
      onKeyDown={trapTab}
      onCancel={event => {
        event.preventDefault()
        if (!loading) onClose()
      }}
    >
      <div className="relative w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
          aria-label="Close"
        >
          <svg aria-hidden="true" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2 id={fieldId + '-title'} className="mb-6 pr-10 text-2xl font-bold text-gray-900">
          {titles[mode]}
        </h2>

        {error && (
          <div role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>
        )}

        {message && (
          <div role="status" className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-800">{message}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor={fieldId + '-email'} className="block text-sm font-medium">Email</label>
            <input
              ref={emailInput}
              id={fieldId + '-email'}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              className={inputClass}
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label htmlFor={fieldId + '-password'} className="block text-sm font-medium">Password</label>
              <input
                id={fieldId + '-password'}
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'register' ? 6 : undefined}
                value={password}
                onChange={event => setPassword(event.target.value)}
                required
                className={inputClass}
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor={fieldId + '-confirm'} className="block text-sm font-medium">Confirm password</label>
              <input
                id={fieldId + '-confirm'}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                required
                className={inputClass}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-blue-600 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'reset' ? 'Send reset link' : titles[mode]}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-gray-600">
          {mode === 'login' ? (
            <>
              <button type="button" disabled={loading} onClick={() => switchMode('reset')} className="font-medium text-blue-600 underline">
                Forgot password?
              </button>
              <button type="button" disabled={loading} onClick={() => switchMode('register')} className="font-medium text-blue-600 underline">
                Sign up
              </button>
            </>
          ) : (
            <button type="button" disabled={loading} onClick={() => switchMode('login')} className="font-medium text-blue-600 underline">
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
