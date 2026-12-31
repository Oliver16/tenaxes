'use server'

import { createClient } from '@/lib/supabase-server'

export async function updatePassword(expectedUserId: string, formData: FormData): Promise<string | null> {
  const password = formData.get('password')
  if (typeof password !== 'string' || password.length < 6) return 'Use at least 6 characters.'
  if (password !== formData.get('confirmPassword')) return 'Passwords do not match.'

  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (error || data.user?.id !== expectedUserId) {
      return 'Your recovery session has expired or changed. Request a new reset link from Sign In.'
    }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    return updateError?.message ?? null
  } catch {
    return 'Could not update your password. Please try again.'
  }
}
