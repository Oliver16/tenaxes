import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { asked, isProfile, pairView, profileList, profileView, questionList, questionView } from '@/lib/admin/matching-map'

export const dynamic = 'force-dynamic'
const respond = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** ?view=profiles | questions | profile&id= | question&slot= | pair&a=&b= */
export async function GET(request: Request) {
  const auth = await requireAdmin()
  if (auth.response) return auth.response
  const p = new URL(request.url).searchParams
  const get = (name: string) => p.get(name) ?? ''
  switch (get('view')) {
    case 'profiles': return respond(profileList())
    case 'questions': return respond(questionList())
    case 'profile': if (isProfile(get('id'))) return respond(profileView(get('id'))); break
    case 'question': if (asked(get('slot'))) return respond(questionView(get('slot'))); break
    case 'pair': if (isProfile(get('a')) && isProfile(get('b')) && get('a') !== get('b')) return respond(pairView(get('a'), get('b'))); break
    default: return respond({ error: 'Unknown view' }, 400)
  }
  return respond({ error: 'Not found' }, 404)
}
