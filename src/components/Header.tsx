'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import Brand from './Brand'
import AuthModal from './AuthModal'

export default function Header() {
  const { user, profile, signOut, loading, isAdmin } = useAuth()
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  const handleSignOut = async () => {
    await signOut()
  }

  const openAuthModal = (mode: 'login' | 'register') => {
    setAuthMode(mode)
    setShowAuthModal(true)
  }

  return (
    <>
      <header className="launch-header">
        <div className="site-bar">
          <div className="site-row">
            <div className="flex items-center gap-8">
              <Link href="/" className="text-xl font-bold text-gray-900">
                <Brand/>
              </Link>
              <nav className="site-links">
                <Link href="/results/sample">Sample profile</Link>
                <Link href="/methodology" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                  Methodology
                </Link>
                {user && (
                  <Link href="/past-surveys" className="text-sm font-medium text-gray-700 hover:text-gray-900">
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
              </nav>
            </div>

            <div className="site-access flex items-center gap-2">
              <Link href="/survey" className="site-begin">Begin &#8599;</Link>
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
                    className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openAuthModal('login')}
                    className="rounded-md px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => openAuthModal('register')}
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

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode={authMode}
      />
    </>
  )
}
