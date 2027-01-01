'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import AuthModal from './AuthModal'

export default function SaveGuest({ result = false, signInOnly = false }: { result?: boolean; signInOnly?: boolean }) {
  const [modal, open] = useState<{ mode: 'login' | 'register'; opener: HTMLElement } | null>(null)
  return <>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
      {!signInOnly && <button type="button" className="min-h-[44px] rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white hover:bg-violet-800"
        onClick={e => open({ mode: 'register', opener: e.currentTarget })}>
        {result ? 'Sign up to save my result' : 'Sign up to save my progress'}
      </button>}
      <button type="button" className="min-h-[44px] font-medium text-violet-800 underline"
        onClick={e => open({ mode: 'login', opener: e.currentTarget })}>Sign in</button>
    </div>
    {modal && createPortal(<AuthModal defaultMode={modal.mode} opener={modal.opener}
      fallbackFocus={null} onClose={() => open(null)} />, document.body)}
  </>
}
