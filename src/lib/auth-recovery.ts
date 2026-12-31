export function hasRecoveryVerifier(supabaseUrl: string, getCookie: (name: string) => string | undefined) {
  try {
    // The Supabase SSR browser client stores the PKCE verifier for this project in a cookie.
    const project = new URL(supabaseUrl).hostname.split('.')[0]
    const value = getCookie(`sb-${project}-auth-token-code-verifier`)
    if (!value) return false
    const decoded = value.startsWith('base64-')
      ? atob(value.slice('base64-'.length).replace(/-/g, '+').replace(/_/g, '/'))
      : value
    const verifier = JSON.parse(decoded)
    return typeof verifier === 'string' && /^[A-Za-z0-9._~-]{43,128}\/(?:PASSWORD_RECOVERY|recovery)$/.test(verifier)
  } catch {
    return false
  }
}
