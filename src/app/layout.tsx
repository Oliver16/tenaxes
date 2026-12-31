import type { Metadata } from 'next'
import './globals.css'
import './prism.css'
import { AuthProvider } from '@/contexts/AuthContext'
import Header from '@/components/Header'

export const metadata: Metadata = {
  title: 'Polyaxis',
  description: 'Map your political beliefs across 18 subjects, explore tensions in your answers and compare with friends.',
  openGraph: {
    title: 'Polyaxis',
    description: 'Map your political beliefs across 18 subjects, explore tensions in your answers and compare with friends.',
    type: 'website',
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
        </AuthProvider>
      </body>
    </html>
  )
}
