'use client'
import { useState } from 'react'
import { questions, type Answers } from '@/lib/d8/bank'
import { caseQuestions } from '@/lib/d8/survey-questions'
import catalog from '@/lib/d8/catalog.json'
import { topics } from './profile-context'

const names:Record<string,string> = catalog.names
const ids = Object.keys(names).sort((a,b) => names[a].localeCompare(names[b]))
type Evidence = { slot?:string; role?:string; value?:number|null }
type Score = { evidence?:Evidence[]; fields?:Record<string,{evidence?:Evidence[]}> }

export default function ProfileContext({result}:{result:{edition?:string; answers:Answers; scores:Record<string,unknown>}}) {
  const [id,select] = useState('')
  const bank = result.edition === 'cases-1' ? caseQuestions : questions
  const score = result.scores[id] as Score | undefined
  const evidence = new Set([...(score?.evidence ?? []), ...Object.values(score?.fields ?? {}).flatMap(f=>f?.evidence ?? [])]
    .filter(x => x.slot && typeof x.value === 'number').map(x => x.slot))
  const selected = Object.values(topics).filter(t=>t.profiles.includes(id) || t.slots.some(s=>evidence.has(s)))
  return <details className="mx-auto max-w-5xl px-5 py-2">
    <summary className="cursor-pointer py-3 font-semibold">Explore answers by profile</summary>
    <p>Compare the answers the scorer cited with your choices in related situations. Related answers give context. They don’t earn extra points or imply that a label fits you.</p>
    <label className="block py-3">Political profile
      <select className="block w-full max-w-full rounded-lg border bg-white p-3 text-black" value={id} onChange={e=>select(e.target.value)}>
        <option value="">Choose a profile</option>
        {ids.map(key=><option key={key} value={key}>{names[key]}</option>)}
      </select>
    </label>
    {selected.map(t=>{
      const rows=t.slots.filter(s=>result.answers[s]!==undefined)
      if (!rows.length) return null
      return <details key={id+t.name} className="border-t">
        <summary className="cursor-pointer py-3">{t.name} ({rows.length})</summary>
        {rows.map(slot=>{
          const answer=result.answers[slot], q=bank[slot]
          const label=(Array.isArray(answer)?answer:[answer]).map(v=>v==='skip'?'Skipped':v==='unsure'?'Not sure':q.options[v]).join(' · ')
          return <div className="pb-4" key={slot}>
            <small>{evidence.has(slot)?'Cited by the scorer':'Related context'}</small>
            <p>{[q.lead,q.stem].filter(Boolean).join(' ').replaceAll('**','')}</p>
            <strong>{label}</strong>
          </div>
        })}
      </details>
    })}
  </details>
}
