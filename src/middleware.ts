import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { hasRecoveryVerifier } from '@/lib/auth-recovery'

export async function middleware(request: NextRequest) {
  if (process.env.D8_MODE === 'live' || (process.env.VERCEL_ENV === 'preview' && process.env.D8_MODE === 'preview')) {
    const path = request.nextUrl.pathname
    if (path === '/survey') {
      const dest = request.nextUrl.clone()
      dest.pathname = '/d8/survey'
      return NextResponse.redirect(dest)
    }
  }
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // Supabase can fall back to its configured Site URL when a redirect is not allowed.
  const code = request.nextUrl.searchParams.get('code')
  if (request.nextUrl.pathname === '/' && code && supabaseUrl &&
      hasRecoveryVerifier(supabaseUrl, name => request.cookies.get(name)?.value)) {
    const destination = new URL('/auth/recovery', request.url)
    destination.searchParams.set('code', code)
    return NextResponse.redirect(destination, {
      headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
    })
  }

  // A missing/misconfigured Supabase environment must not take down every
  // route - session refresh is best-effort. Anonymous pages work without it.
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error(
      'Supabase env vars missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY); skipping auth session refresh.'
    )
    return response
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  // Refresh session if expired - required for Server Components
  // Gracefully handle auth errors (e.g., AuthSessionMissingError)
  try {
    await supabase.auth.getUser()
  } catch (error) {
    // Ignore auth errors - user is simply not authenticated
    // The session refresh attempt is best-effort
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
