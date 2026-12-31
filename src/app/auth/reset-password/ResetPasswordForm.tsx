'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { updatePassword } from './actions'

export default function ResetPasswordForm({ userId, email }: { userId: string, email?: string }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [complete, setComplete] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      const error = await updatePassword(userId, data)
      if (error) setError(error)
      else setComplete(true)
    } catch {
      setError('Could not update your password. Please try again.')
    } finally {
      setPending(false)
    }
  }

  if (complete) {
    return (
      <>
        <p role="status">Your password was updated.</p>
        <Link href="/" className="mt-4 inline-block underline">Return to Polyaxis</Link>
      </>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {email && <p className="text-sm text-gray-600">Account email {email}</p>}
      <div>
        <label htmlFor="new-password" className="block font-medium">New password</label>
        <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={6} required
          className="mt-1 block w-full rounded-md border px-3 py-2" />
      </div>
      <div>
        <label htmlFor="confirm-password" className="block font-medium">Confirm new password</label>
        <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={6} required
          className="mt-1 block w-full rounded-md border px-3 py-2" />
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={pending} className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
        {pending ? 'Updating…' : 'Update password'}
      </button>
    </form>
  )
}
