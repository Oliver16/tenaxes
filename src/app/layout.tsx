import type { Metadata } from 'next'
import './globals.css'
import './prism.css'
import { AuthProvider } from '@/contexts/AuthContext'
import Header from '@/components/Header'
import Logo from '@/components/Logo'

export const metadata: Metadata = {
  metadataBase: new URL('https://polyaxis.org'),
  twitter: {card:'summary_large_image',images:['/social-preview']},
  title: 'Polyaxis',
  description: 'Map your political beliefs across 18 subjects, explore tensions in your answers and compare with friends.',
  openGraph: {
    title: 'Polyaxis',
    description: 'Map your political beliefs across 18 subjects, explore tensions in your answers and compare with friends.',
    type: 'website', images:[{url:'/social-preview',width:1200,height:630,alt:'Polyaxis political assessment'}],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="font-sans">
        <AuthProvider>
          <Header />
          {children}
          <footer className="border-t border-slate-200 bg-[#17152d] px-6 py-8 text-sm text-white">
            <nav aria-label="Footer" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-4">
              <a className="mr-auto" href="/"><Logo height={27} on="dark"/></a>
              <a href="/methodology">Methodology</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              <a href="/contact">Contact</a>
            </nav>
          </footer>
        </AuthProvider>
      </body>
    </html>
  )
}
