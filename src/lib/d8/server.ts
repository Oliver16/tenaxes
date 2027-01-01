import 'server-only'
import { route, validateAnswers, type Answers } from './bank'
import { isOpen, validPresentation, type Interactions } from './edition'
import { catalogFor } from './catalogs'
import { parseClosed } from './closed'

export const VERSION = '08.9'
export function enabled() {
  return process.env.D8_MODE === 'preview' || process.env.D8_MODE === 'live'
}
export function reply(body: unknown, status = 200) {
  return Response.json(body, {status, headers:{'Cache-Control':'private, no-store', 'Vary':'Cookie'}})
}
export const failure = (error: string, status: number) => reply({error}, status)

export async function parseWrite(req: Request, complete: boolean) {
  if (!enabled()) return failure('Not available',404)
  if (req.headers.get('sec-fetch-site') === 'cross-site' ||
      (req.headers.has('origin') && req.headers.get('origin') !== new URL(req.url).origin)) {
    return failure('Cross-site request rejected',403)
  }
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return failure('Expected JSON',415)
  if (Number(req.headers.get('content-length')) > 131072) return failure('Body too large',413)
  let body
  try {
    const text = await req.text()
    if (text.length > 131072) return failure('Body too large',413)
    body = JSON.parse(text)
  } catch { return failure('Invalid JSON',400) }
  if (body?.version !== VERSION || !isOpen(body.edition) || !validPresentation(body.edition,body.orderIndex,body.interactions)) return failure('Refresh to load the current survey',409)
  if (!Number.isSafeInteger(body.revision) || body.revision < 0 || !validateAnswers(body.answers,body.edition))
    return failure('Invalid answers or revision',400)
  const {used,remaining,limited,draftAnswers} = route(body.answers,body.edition,body.orderIndex)
  if (limited || (complete && remaining.length)) return reply({error:'Survey incomplete',remaining},422)
  const answers = complete ? used : draftAnswers ?? used
  const interactions = body.interactions && Object.fromEntries(
    Object.entries(body.interactions).filter(([key]) => Object.prototype.hasOwnProperty.call(answers,key))
  ) as Interactions | undefined
  // Closed follow-ups travel beside a draft only. A submission never carries them to the scorer or the result.
  const closed = complete || body.closed === undefined ? undefined : parseClosed(body.closed,body.edition,answers)
  return {answers, closed, interactions, orderIndex:body.orderIndex as number | undefined, revision:body.revision as number, edition:body.edition as string | undefined}
}

export async function scoreRouted(answers: Answers, edition?: string, orderIndex?: number): Promise<Record<string,unknown>> {
  const secret = process.env.D8_SCORER_SECRET
  const endpoint = process.env.D8_SCORER_URL
  if (!endpoint || !secret || secret.length < 32) throw new Error('Scorer unavailable')
  const internal = endpoint === '/api/d8_score'
  const url = internal ? new URL(endpoint,'https://'+process.env.VERCEL_URL) : new URL(endpoint)
  const headers:Record<string,string>={'Content-Type':'application/json',Authorization:'Bearer '+secret}
  if(internal){
    if(!process.env.VERCEL_URL || !url.hostname.endsWith('.vercel.app')) throw new Error('Missing deployment domain')
    if(process.env.VERCEL_OIDC_TOKEN){
      headers['x-vercel-trusted-oidc-idp-token']=process.env.VERCEL_OIDC_TOKEN
    }else if(process.env.VERCEL_AUTOMATION_BYPASS_SECRET){
      headers['x-vercel-protection-bypass']=process.env.VERCEL_AUTOMATION_BYPASS_SECRET
    }else if(process.env.VERCEL_ENV==='preview'){
      const {headers:requestHeaders}=await import('next/headers')
      const access=requestHeaders().get('x-vercel-oidc-token')
      if(access)headers['x-vercel-trusted-oidc-idp-token']=access
    }
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1'))
    throw new Error('Invalid scorer URL')
  const result = await fetch(url, {
    method:'POST', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(20000),
    headers,
    body:JSON.stringify({version:VERSION,answers,edition,orderIndex})
  })
  if (!result.ok) throw new Error('Scorer unavailable')
  const data = await result.json()
  const { names, stances } = catalogFor(edition), expected = Object.keys({ ...names, ...stances?.names })
  if (data?.version !== VERSION || !data.scores || Object.keys(data.scores).length !== expected.length ||
      expected.some(p => !['full','qualified','scoped','shared','hidden'].includes(data.scores[p]?.grade)))
    throw new Error('Unexpected score response')
  return data.scores
}
