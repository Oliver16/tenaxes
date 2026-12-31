import Link from 'next/link'
import { createClient } from '@/lib/supabase-server'
import ResetPasswordForm from './ResetPasswordForm'

export const metadata = {
  title: 'Reset your password',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

async function recoveryUser() {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    return error ? null : data.user
  } catch {
    return null
  }
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = searchParams.error ? null : await recoveryUser()
  return (
    <main className="paper min-h-screen p-4 sm:py-12">
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h1 className="mb-6 text-3xl font-bold">Reset your password</h1>
        {user ? <ResetPasswordForm userId={user.id} email={user.email} /> : (
          <>
            <p>This reset link is invalid or has expired. Open Sign In and select Forgot password to request a new link.</p>
            <Link href="/" className="mt-4 inline-block underline">Return to Polyaxis</Link>
          </>
        )}
      </div>
    </main>
  )
}
