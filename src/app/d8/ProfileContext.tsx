'use client'
import { useMemo, useState } from 'react'
import { questions, type Answers } from '@/lib/d8/bank'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import descriptions from './profile-descriptions.json'
import catalog from '@/lib/d8/catalog.json'
import { applicationReadings } from './application-readings'
import { topicsForEdition } from './profile-context'

const names:Record<string,string> = catalog.names
const ids = Object.keys(names).sort((a,b) => names[a].localeCompare(names[b]))
type Evidence = { slot?:string; value?:number|null; met?:boolean }
type Score = { evidence?:Evidence[]; fields?:Record<string,{evidence?:Evidence[]}>; applications?:Record<string,string[]> }

export default function ProfileContext({result}:{result:{edition?:string; answers:Answers; scores:Record<string,unknown>}}) {
  const [id,select] = useState('')
  const bank = result.edition ? questionsForEdition(result.edition) : questions
  const topics = topicsForEdition(result.edition)
  const readings = useMemo(() => new Map(
    applicationReadings(result.answers, result.edition).map(reading => [reading.slot, reading]),
  ), [result.answers, result.edition])
  const score = result.scores[id] as Score | undefined
  const evidence = new Set([...(score?.evidence ?? []), ...Object.values(score?.fields ?? {}).flatMap(f=>f?.evidence ?? [])]
    .filter(x => x.slot && (typeof x.value === 'number' || typeof x.met === 'boolean')).map(x => x.slot))
  const applications = new Set(Object.values(score?.applications ?? {}).flat())
  const selected = Object.values(topics).filter(t=>t.profiles.includes(id) || t.slots.some(s=>evidence.has(s) || applications.has(s)))
  return <details className="d8g-act">
    <summary>Explore answers by profile</summary>
    <p>See the evidence used in the profile comparison alongside your choices in related situations.</p>
    <label className="block py-3">Political profile
      <select className="block w-full max-w-full rounded-lg border bg-white p-3 text-black" value={id} onChange={e=>select(e.target.value)}>
        <option value="">Choose a profile</option>
        {ids.map(key=><option key={key} value={key}>{names[key]}</option>)}
      </select>
    </label>
    {id && <p className="mb-4 leading-relaxed">{descriptions[id as keyof typeof descriptions]}</p>}
    {selected.map(t=>{
      const rows=t.slots.filter(s=>bank[s] && result.answers[s]!==undefined)
      if (!rows.length) return null
      return <details key={id+t.name} className="border-t">
        <summary>{t.name} ({rows.length})</summary>
        {rows.map(slot=>{
          const answer=result.answers[slot], q=bank[slot]
          const label=(Array.isArray(answer)?answer:[answer]).map(v=>v==='skip'?'Skipped':v==='unsure'?'Not sure':q.options[v]).join(' · ')
          const reading = readings.get(slot)
          return <div className="pb-4" key={slot}>
            <small>{evidence.has(slot)?'Cited by the scorer':applications.has(slot)?'Used in a profile finding':'Related context'}</small>
            <p>{[q.lead,q.stem].filter(Boolean).join(' ').replaceAll('**','')}</p>
            <strong>{label}</strong>
            {reading && <p className="note">{reading.text}</p>}
          </div>
        })}
      </details>
    })}
  </details>
}
