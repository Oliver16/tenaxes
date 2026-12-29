import {origin} from '@/lib/search'
import type { Metadata } from 'next'
import './globals.css'
import './prism.css'
import { AuthProvider } from '@/contexts/AuthContext'
import Header from '@/components/Header'

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: 'Polyaxis',
  robots: {index:false,follow:false},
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
