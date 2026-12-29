import { NextResponse } from 'next/server'
import { loadBank } from '@/lib/v3/bank-server'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const edition = new URL(request.url).searchParams.get('edition')
  try {
    const bank = await loadBank(edition === null ? undefined : Number(edition))
    return NextResponse.json(bank, { status: bank ? 200 : 404, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Survey temporarily unavailable' }, { status: 503 })
  }
}
