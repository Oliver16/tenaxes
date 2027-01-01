'use client'
import { useMemo, useState } from 'react'
import { questions, type Answers } from '@/lib/d8/bank'
import { plain } from '@/lib/d8/labels'
import { questionsForEdition } from '@/lib/d8/survey-questions'
import { catalogFor } from '@/lib/d8/catalogs'
import { applicationReadings } from './application-readings'
import { topicsForEdition } from './profile-context'

type Evidence = { slot?:string; value?:number|null; met?:boolean }
type Score = { evidence?:Evidence[]; fields?:Record<string,{evidence?:Evidence[]}>; applications?:Record<string,string[]> }

export default function ProfileContext({result}:{result:{edition?:string; answers:Answers; scores:Record<string,unknown>}}) {
  const [id,select] = useState('')
  const { names, stances } = catalogFor(result.edition)
  const ids = useMemo(() => Object.keys(names).sort((a,b) => names[a].localeCompare(names[b])), [names])
  // Only what this result was scored for, as on the matches view. One saved before there were stances lists none.
  const groups = useMemo(() => !stances ? [] : [['Personal belief','Personal beliefs'],['Issue stance','Issue stances'],['Specific finding','Specific findings']].map(([kind,label]) => ({ label,
    ids: Object.keys(stances.names).filter(key => stances.kinds[key]===kind && key in result.scores).sort((a,b) => stances.names[a].localeCompare(stances.names[b])),
  })).filter(group => group.ids.length), [stances, result.scores])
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
        {stances && groups.map(group=><optgroup key={group.label} label={group.label}>{group.ids.map(key=><option key={key} value={key}>{stances.names[key]}</option>)}</optgroup>)}
      </select>
    </label>
    {selected.map(t=>{
      const rows=t.slots.filter(s=>bank[s] && result.answers[s]!==undefined)
      if (!rows.length) return null
      return <details key={id+t.name} className="border-t">
        <summary>{t.name} ({rows.length})</summary>
        {rows.map(slot=>{
          const answer=result.answers[slot], q=bank[slot]
          const label=(Array.isArray(answer)?answer:[answer]).map(v=>v==='skip'?'Skipped':v==='unsure'?'Not sure':plain(q.options[v])).join(' · ')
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
