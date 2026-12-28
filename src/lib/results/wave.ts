import type {QuestionWithLinks} from '../database.types'

export function waveSamples(questions: QuestionWithLinks[], responses: Record<number,number|null>) {
  return [...questions].sort((a,b)=>a.id-b.id).map(q=>{
    const answer = responses[q.id]
    const primary = q.question_axis_links?.find(l=>l.role==='primary')
    return {
      id:q.id, prompt:q.text.split(' In other words')[0], axis:primary?.axis_id ?? q.axis_id,
      key:primary?.axis_key ?? q.key,
      applied:q.question_type==='applied',
      value:typeof answer==='number' ? answer : null
    }
  })
}
export type Sample = ReturnType<typeof waveSamples>[number]

export type Dimension = {
  axis_id: string
  name: string
  score: number
  pole_negative?: string | null
  pole_positive?: string | null
}

export function signed(value: number) {
  const n = Math.round(value * 100)
  return (n > 0 ? '+' : '') + n
}

