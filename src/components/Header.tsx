'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import Brand from './Brand'
import AuthModal from './AuthModal'

export default function Header() {
  const { user, profile, signOut, loading, isAdmin } = useAuth()
  const [authModal, setAuthModal] = useState<{ mode: 'login' | 'register', opener: HTMLButtonElement } | null>(null)
  const brand = useRef<HTMLAnchorElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setMenuOpen(false), [pathname])

  const handleSignOut = async () => {
    await signOut()
  }

  return (
    <>
      <header className="launch-header">
        <div className="site-bar">
          <div className="site-row" data-menu-open={menuOpen}>
              <Link ref={brand} href="/" className="site-brand text-xl font-bold text-gray-900" onClick={() => setMenuOpen(false)}>
                <Brand/>
              </Link>
              {pathname !== '/d8/survey' && <Link href="/survey" className="site-begin"  onClick={() => setMenuOpen(false)}>Begin &#8599;</Link>}
              <button className="site-menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen} aria-controls="site-navigation site-account"
                onClick={() => setMenuOpen(v => !v)}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  {menuOpen ? <path d="M6 6l12 12M18 6L6 18"/> : <path d="M4 6h16M4 12h16M4 18h16"/>}
                </svg>
              </button>
              <nav id="site-navigation" className="site-links" aria-label="Main navigation"
                onClick={e => { if ((e.target as HTMLElement).closest('a')) setMenuOpen(false) }}>
                <Link href="/sample">Sample profile</Link>
                <Link href="/methodology" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                  Methodology
                </Link>
                {user && (
                  <Link href="/d8/history" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                    Past Results
                  </Link>
                )}
                {isAdmin && (
                  <Link href="/admin" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                    Analytics
                  </Link>
                )}
                {isAdmin && (
                  <Link href="/admin/questions" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                    Questions
                  </Link>
                )}
                {isAdmin && <Link href="/admin/users" className="text-sm font-medium text-gray-700 hover:text-gray-900">Users</Link>}
              </nav>

            <div id="site-account" className="site-access flex items-center gap-2">
              {!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? null : loading ? (
                <div className="h-8 w-8 animate-pulse rounded-full bg-gray-200" />
              ) : user ? (
                <div className="flex items-center gap-4">
                  <div className="text-sm">
                    <div className="hidden max-w-40 truncate font-medium text-gray-900 lg:block">{profile?.email}</div>
                    {isAdmin && (
                      <div className="text-xs text-blue-600">Admin</div>
                    )}
                  </div>
                  <button
                    onClick={handleSignOut}
                    className="sign-out text-sm font-medium"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={event => setAuthModal({ mode: 'login', opener: event.currentTarget })}
                    className="rounded-md px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={event => setAuthModal({ mode: 'register', opener: event.currentTarget })}
                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {authModal && (
        <AuthModal
          onClose={() => setAuthModal(null)}
          defaultMode={authModal.mode}
          opener={authModal.opener}
          fallbackFocus={brand.current}
        />
      )}
    </>
  )
}
