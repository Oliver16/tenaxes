import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url)
  const destination = new URL('/auth/reset-password', origin)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')

  try {
    if (!searchParams.has('error') && !searchParams.has('error_code')) {
      if (code && !tokenHash) {
        const supabase = await createClient()
        const { data, error } = await supabase.auth.exchangeCodeForSession(code)
        if (!error && data.session) return redirect(destination)
      } else if (tokenHash && !code && searchParams.get('type') === 'recovery') {
        const supabase = await createClient()
        const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
        if (!error && data.session) return redirect(destination)
      }
    }
  } catch {
    // Expired links and transient auth failures both require a fresh recovery request.
  }

  destination.searchParams.set('error', 'invalid-link')
  return redirect(destination)
}

function redirect(destination: URL) {
  return NextResponse.redirect(destination, {
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  })
}
