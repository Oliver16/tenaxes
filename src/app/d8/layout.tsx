import { notFound } from 'next/navigation'
import { enabled } from '@/lib/d8/server'

export const dynamic = 'force-dynamic'
export const metadata = { robots:{index:false,follow:false}, referrer:'no-referrer' }
export default function D8Layout({children}:{children:React.ReactNode}) {
  if (!enabled()) notFound()
  return children
}
