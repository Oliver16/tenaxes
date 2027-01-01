import { privateResultId } from '@/lib/results/access-policy'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  const target = request.cookies.get('d8-return')?.value
  const path = target === 'survey' ? '/d8/survey'
    : target && privateResultId.test(target) ? '/d8/results/' + target : '/'
  const response = NextResponse.redirect(new URL(path, requestUrl.origin))
  response.cookies.set('d8-return', '', { path: '/auth/callback', maxAge: 0 })
  return response
}
