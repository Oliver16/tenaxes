'use client'
import {useSurveyBank} from './SurveyBank'

import {useMemo,useState} from 'react'
import ComparisonDetail from './ComparisonDetail'
import {rc3People,rc3PeopleRoster,rc3PeopleGroups,historicalItems} from '@/lib/v3/rc3-people'
import PriorityRelationships from './PriorityRelationships'
import {summarizePriorities} from '@/lib/v3/rc3-priority-summary'
import {rc3PrioritySchedule,rc3PriorityReport,rc3ConflictOrder,type OrdinaryResponses,type PriorityAnswer,type Rc3Profile} from '@/lib/v3/rc3-profile'

export function Rc3Priorities({priority,seed,profile,sample}:{priority:Record<string,PriorityAnswer|undefined>;seed:string;profile:Rc3Profile;sample?:string}){
  const [demo,setDemo]=useState(false)
  const bank=useSurveyBank()
  const actual=useMemo(()=>rc3PriorityReport(seed,priority,profile,bank).filter(p=>p.answer!==undefined),[seed,priority,profile,bank])
  // Explicit UI-only examples, never added to the frozen panel or scored as its answers.
  const illustrative=useMemo(()=>rc3PriorityReport(seed,Object.fromEntries(rc3PrioritySchedule(seed,bank).map((p,i)=>[p.id,([1,-2,0,'reject',2,-1,'onlyA',null] as PriorityAnswer[])[i%8]])),profile,bank),[seed,profile,bank])
  const report=summarizePriorities(rc3ConflictOrder(demo?illustrative:actual,demo),demo)
  return <section className="rounded-xl bg-white shadow-sm p-4 sm:p-7">
    <h2 className="text-3xl">Value priorities</h2>
    <p className="mt-2 text-sm text-slate-600">These trade-offs show what you prioritized in specific situations. They don’t change your position scores.</p>
    {sample&&!actual.length&&<div className="mt-4 rounded-xl bg-violet-50 p-4 text-sm">
      <p>This sample has no recorded trade-offs. Mock choices are illustrative only.</p>
      <button type="button" onClick={()=>setDemo(!demo)} className="mt-2 font-semibold text-violet-800 underline">{demo?'Hide illustrative choices':'Preview illustrative choices'}</button>
    </div>}
    {report.rows.length?<PriorityRelationships report={report}/>:!sample&&<p>No trade-offs recorded.</p>}
  </section>
}

type PersonComparison=ReturnType<typeof rc3People>[number]
function PeopleRow({person:p,kind='manual',onRemove}:{person:PersonComparison;kind?:'shared'|'opposing'|'manual';onRemove?:()=>void}){
  const total=p.pairs.length
  return <div className="py-3">
    <details className="group">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="font-semibold text-slate-900">{p.name}</h4>
          <strong className={'font-mono text-sm shrink-0 '+(kind==='opposing'?'text-violet-800':'text-teal-800')}>{kind==='opposing'?p.opposed:kind==='shared'?p.same:total}/{total} <span className="font-sans text-xs font-medium">{kind==='opposing'?'opposite':kind==='shared'?'same side':'shared'}</span></strong>
        </div>
        <div className="mt-2 flex overflow-hidden rounded-full h-2 bg-gray-100" aria-label={p.same+' same side, '+p.opposed+' opposite, '+p.neutral+' neutral on either side'}>
          {p.same>0&&<span className="bg-teal-600" style={{width:p.same/total*100+'%'}}/>}{p.opposed>0&&<span className="bg-violet-600" style={{width:p.opposed/total*100+'%'}}/>}{p.neutral>0&&<span className="bg-gray-300" style={{width:p.neutral/total*100+'%'}}/>}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500"><span>{total} shared questions · {p.dimensions} dimensions{!p.eligible?' · Limited evidence':''}</span><span className="text-violet-700 font-medium group-open:hidden">Compare +</span><span className="text-violet-700 font-medium hidden group-open:inline">Close −</span></div>
      </summary>
      <p className="mt-3 text-sm text-slate-600">{p.context} · {p.era} · {p.sources} sources</p>
      <ComparisonDetail name={p.name} pairs={kind==='opposing'?p.pairs.filter(q=>q.user*q.estimate<0):p.pairs} sources={p.evidence} opposing={kind==='opposing'}/>
    </details>
    {onRemove&&<button type="button" onClick={onRemove} className="mt-2 text-xs text-slate-500 hover:text-violet-800 underline">Remove {p.name}</button>}
  </div>
}
export function Rc3PeopleMatches({answers,added,setAdded}:{answers:OrdinaryResponses;added:string[];setAdded:(update:(old:string[])=>string[])=>void}){
  const bank=useSurveyBank()
  const comparableHistoricalItems=historicalItems(bank)
  const people=useMemo(()=>rc3People(answers,true,bank),[answers,bank])
  const {shared,opposing}=useMemo(()=>rc3PeopleGroups(people),[people])
  const [search,setSearch]=useState('')
  const term=search.trim().toLowerCase()
  const results=term?rc3PeopleRoster.filter(p=>p.name.toLowerCase().includes(term)||p.context.toLowerCase().includes(term)).slice(0,12):[]
  const personByName=new Map(people.map(p=>[p.name,p]))
  const add=(name:string)=>{setAdded(old=>old.includes(name)?old:[...old,name]);setSearch('')}
  return <section className="rounded-xl bg-white shadow-sm p-5 sm:p-7">
    <h2 className="text-3xl">People matches</h2>
    <p className="mt-2 text-sm text-slate-600">Compare your answers with documented estimates of public figures on shared questions. {people.filter(p=>p.eligible).length} figures currently have enough comparable evidence for these lists.</p>
    <div className="mt-4 flex flex-wrap gap-4 text-xs"><span className="flex items-center gap-1.5 text-teal-800"><span className="h-2 w-2 rounded-sm bg-teal-600"/>Same side</span><span className="flex items-center gap-1.5 text-violet-800"><span className="h-2 w-2 rounded-sm bg-violet-600"/>Opposite</span><span className="flex items-center gap-1.5 text-slate-500"><span className="h-2 w-2 rounded-sm bg-gray-300"/>Neutral on either side</span></div>
    <div className="mt-5 grid gap-7 md:grid-cols-2">
      <section><h3 className="text-xl font-semibold text-slate-900">Shared views</h3><p className="mt-1 text-xs text-slate-500">Most answers on the same side.</p><div className="mt-3 divide-y divide-gray-200">{shared.map(p=><PeopleRow person={p} kind="shared" key={p.name}/>)}</div>{!shared.length&&<p className="mt-3 text-sm text-slate-600">No sufficiently supported comparisons.</p>}</section>
      <section><h3 className="text-xl font-semibold text-slate-900">Opposing views</h3><p className="mt-1 text-xs text-slate-500">Most answers on opposite sides.</p><div className="mt-3 divide-y divide-gray-200">{opposing.map(p=><PeopleRow person={p} kind="opposing" key={p.name}/>)}</div>{!opposing.length&&<p className="mt-3 text-sm text-slate-600">No sufficiently supported opposing comparisons.</p>}</section>
    </div>
    <details className="mt-4 text-xs text-slate-500"><summary className="cursor-pointer font-semibold text-violet-700">How comparisons are selected</summary><p className="mt-2">Top five per list, ordered by raw same-side or opposite-answer counts, then share of overlapping answers. The denominator is displayed because evidence varies. Automatic lists require at least five shared answers, three dimensions and two sources. Only {comparableHistoricalItems.length} main statements and premises match the previous bank; old explanatory glosses are not carried over. Estimates are provisional, not whole-person scores.</p></details>
    <section className="mt-7 border-t border-[#ded9e8] pt-5">
      <h3 className="text-xl font-semibold">Add a person to compare</h3><p className="mt-1 text-sm text-slate-600">Search all {rc3PeopleRoster.length} figures. People without comparable source evidence can be added, but receive no inferred score.</p>
      <label className="sr-only" htmlFor="rc3-person-search">Search historical figures</label>
      <input id="rc3-person-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or context…" className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-violet-500"/>
      {term&&<div className="mt-2 rounded-lg border border-gray-200 max-h-72 overflow-y-auto">{results.length?results.map(p=><button key={p.name} type="button" disabled={added.includes(p.name)} onClick={()=>add(p.name)} className="w-full text-left px-3 py-2.5 border-b border-gray-100 last:border-0 hover:bg-violet-50 disabled:opacity-50 flex justify-between gap-2"><span><strong className="text-sm">{p.name}</strong><span className="block text-xs text-slate-500">{p.context}</span></span><span className="text-xs text-violet-700 shrink-0">{added.includes(p.name)?'Added':personByName.has(p.name)?personByName.get(p.name)!.pairs.length+' shared · Add +':'Research pending · Add +'}</span></button>):<p className="p-3 text-sm text-slate-600">No figures match that search.</p>}</div>}
      {added.length>0&&<div className="mt-4 divide-y divide-gray-200"><h4 className="pb-2 font-semibold text-slate-900">Your comparisons</h4>{added.map(name=>{
        const p=personByName.get(name),r=rc3PeopleRoster.find(r=>r.name===name)
        return p?<PeopleRow key={name} person={p} onRemove={()=>setAdded(old=>old.filter(n=>n!==name))}/>:<div key={name} className="py-3 flex items-start justify-between gap-3"><div><p className="font-semibold">{name}</p><p className="text-xs text-slate-500 mt-1">{r?.context} · No comparable source-backed answers yet.</p></div><button type="button" className="text-sm text-violet-700" onClick={()=>setAdded(old=>old.filter(n=>n!==name))} aria-label={'Remove '+name}>Remove</button></div>
      })}</div>}
    </section>
  </section>
}
