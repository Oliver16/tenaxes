import type { Metadata } from 'next'
import './globals.css'
import './prism.css'
import { AuthProvider } from '@/contexts/AuthContext'
import { BANDS, SUBJECTS } from '@/lib/d8/bands'
import Header from '@/components/Header'
import Logo from '@/components/Logo'
import { catalogFor } from '@/lib/d8/catalogs'
import { newest } from '@/lib/d8/editions'
import { LandingProfiles } from './d8/landing-profiles'

export const metadata: Metadata = {
  metadataBase: new URL('https://polyaxis.org'),
  twitter: {card:'summary_large_image',images:['/social-preview']},
  applicationName: 'Polyaxis',
  // pages without their own words; public ones set theirs with page() in lib/seo
  title: 'Polyaxis',
  description: `A political test that maps ${BANDS} of your beliefs across ${SUBJECTS} subjects.`,
}

const { names, stances } = catalogFor(newest)
const compared = { profiles: Object.keys(names).length, stances: !!stances }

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
          <LandingProfiles value={compared}>{children}</LandingProfiles>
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
