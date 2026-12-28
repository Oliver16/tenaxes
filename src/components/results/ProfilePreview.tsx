import MatchDetails from './MatchDetails'
import {questionTrace,targetTrace,type AuditData} from '@/lib/results/profile-audit'
import IntensityComparison from './IntensityComparison'
import {comparisonAt} from '@/lib/calibrated-profile'
import {responseEvidence,hybridWeights} from '@/lib/hybrid-profile'
import {calculateAxisScoresFromLinks} from '@/lib/scorer'
import trials from '@/lib/results/calibrated-trials.json'
import Link from 'next/link'
import type {ResultAnalysis} from '@/lib/results/load-result-analysis'
import {AXES,type AxisId} from '@/lib/instrument'
import {POLITICAL_PROFILES} from '@/lib/political-families'
import {tendencies} from '@/lib/political-profile'
import {references} from '@/lib/archetype-sources'
import {scoresById,qualifiedScores,targetFor} from '@/lib/flavor-matcher'
import {examples} from '@/lib/results/mixed-examples'

function pole(axis:AxisId,sign:number){
  return sign===0?'Middle':sign>0?AXES[axis].pole_positive:AXES[axis].pole_negative
}
function points(v:number){return Math.round(v*100)}

export default function ProfilePreview({analysis,example}:{analysis:ResultAnalysis;example?:string}){
  const sample=analysis.sessionId==='sample'
  const person=sample?examples.find(p=>p.name===example):undefined
  const raw=person?Object.fromEntries(Object.keys(AXES).map((id,i)=>[id,person.views[i]/4]))
    :scoresById([...analysis.coreAxes,...analysis.facets])
  const coverage=person?undefined:analysis.axisCoverage
  const q=qualifiedScores(raw,coverage)
  const evidence=person?undefined:responseEvidence(calculateAxisScoresFromLinks(
    analysis.responses,analysis.questions,AXES
  ).questionContributions)
  const comparisons=Array.from({length:10},(_,i)=>comparisonAt(q,coverage,evidence,100-10*i))
  const result=comparisons[0].adjusted
  const matches=result.matches
  const rows=comparisons.map(({percent,adjusted,retained,trials,rivals,step})=>{
    const leaders=adjusted.matches.slice(0,Math.max(5,adjusted.matches.filter(m=>m.close).length))
    const baseline=leaders.map(m=>({name:m.name,score:points(m.raw),close:leaders.length>1&&leaders[0].raw-leaders[1].raw<=.05+1e-12}))
    const hybrid=leaders.map(m=>{
      const t=POLITICAL_PROFILES.find(p=>p.id===m.flavor_id)!
      const traits=Object.values(AXES).map(({id})=>{
        const c=t.components.find(item=>item.axis===id)
        const value=q[id]===undefined?null:q[id]*(percent/100)
        return {axis:id,value,target:c&&value!==null?c.direction*targetFor(c.weight):null,
          weight:c?.weight??0}
      })
      return {name:m.name,score:points(m.affinity),close:m.close,scale:m.scale,traits}
    })
    return {percent,baseline,hybrid,retained,trials,rivals,step}
  })
  const displayed=new Set(rows.flatMap(r=>r.hybrid.map(m=>m.name)))
  const audit:AuditData={
    bank:analysis.bankVersion,
    illustrative:!!person,
    questions:questionTrace(analysis.questions,person?undefined:analysis.responses),
    definitions:Object.fromEntries(POLITICAL_PROFILES.filter(p=>displayed.has(p.name)).map(p=>[p.name,{
      sources:p.sources,traits:Object.fromEntries(p.components.map(c=>[c.axis,targetTrace(p,c.axis)]))
    }]))
  }
  const traits=result.reason?[]:tendencies(raw,coverage)
  const top=matches[0]
  const lead=POLITICAL_PROFILES.find(p=>p.id===top?.flavor_id)
  const original=analysis.result.top_flavors as unknown as {model?:string}[]|null
  const url='/results/'+encodeURIComponent(analysis.sessionId)+'/types'
  const close=matches.filter(m=>m.close)
  const shown=matches.slice(0,Math.max(5,close.length))
  const sufficient=Object.keys(q).length>=12
  return <section className="profile-preview space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Political types</h1>
      {!person&&original?.length&&original[0].model!=='polyaxis-120-v1'?<Link href={url+'?mode=original'} className="text-sm underline">View saved result</Link>:null}
    </div>
    {sample&&<div>
      <p className="text-sm mb-3">Try the sample questionnaire or explore six fictional voters.</p>
      <div className="flex flex-wrap gap-2">{['Sample',...examples.map(p=>p.name)].map(name=>
        <Link key={name} scroll={false} className="example-choice" aria-current={name===(person?.name??'Sample')?'page':undefined}
          href={name==='Sample'?url:url+'?example='+name}>{name}</Link>)}</div>
      {person&&<p className="mt-3">{person.story} <small>Illustrative scores across all 18 dimensions.</small></p>}
    </div>}
    <div className="profile-summary">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-widest">Political family / {lead?.family??'Individual profile'}</p>
        {top&&<b className="tabular-nums">{points(top.affinity)}/100 &middot; resemblance</b>}
      </div>
      <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight">{close.length>1?'Several close matches':top?.name??(result.reason==='noise'?'No consistent pattern':sufficient?'Mixed profile':'More answers needed')}</h2>
      <p className="mt-3">{close.length>1?'These profiles are within five points. Compare their waveforms below.':top?.description??(sufficient?'No broad profile fits closely enough. Individual positions can still stand out.':'At least 12 dimensions need enough answers.')}</p>
      {close.length>1&&<p className="mt-3 text-sm">{close.map(m=>m.name+' ('+points(m.affinity)+')').join(', ')}</p>}
      <p className="mt-3 text-sm">Intensity {points(result.amplitude)}/100 &middot; {result.eligible} dimensions &middot; {person?"Illustration":result.evidenceLevel+" response evidence"}</p>

    </div>
    <MatchDetails leaders={rows[0].hybrid} who={person?.name??(sample?"Sample":"You")}/>
    {sufficient&&<IntensityComparison audit={audit} key={person?.name??analysis.sessionId} who={person?.name??(sample?"Sample":"You")} rows={rows} trials={person?trials[person.name as keyof typeof trials]:undefined}/>}
    {traits.length>0&&<section>
      <h2 className="text-xl font-semibold">What stands out</h2>
      <p className="text-sm mb-3">These tendencies can coexist. The bars show distance from the middle on a 100-point scale.</p>
      <div className="grid sm:grid-cols-2 gap-3">{traits.slice(0,6).map(t=>
        <div key={t.name} className="rounded-xl border bg-white p-4">
          <div className="flex justify-between gap-2"><strong>{t.name}</strong><b className="text-teal-700">{points(t.strength)}</b></div>
          <div className="rank-scale"><i style={{width:points(t.strength)+'%',background:'#00776f'}}/></div>
          <p className="text-sm text-slate-600">{t.axes.map(([id,sign])=>t.axes.length===1?AXES[id].name:pole(id,sign)).join(' + ')}</p>
        </div>)}</div>
    </section>}
    {shown.length>0&&<section>
      <h2 className="text-xl font-semibold">Scoring details and sources</h2>
      <p className="text-sm mb-3">Open a profile to see where you align and where you differ. Fit scores measure resemblance on the traits shown.</p>
      {shown.map(m=>{
        const t=POLITICAL_PROFILES.find(p=>p.id===m.flavor_id)!
        return <details key={t.id} className="rounded-xl border bg-white p-4 mb-3">
          <summary className="cursor-pointer">
            <strong>{m.name}</strong> &middot; {points(m.affinity)}/100
            <div className="rank-scale"><i style={{width:points(m.affinity)+'%',background:t.color}}/></div>
            <span className="text-sm">{t.description}</span>
          </summary>
          <p className="my-3 text-sm">{t.rationale} Compared on {m.dimensions} of {t.components.length} defined dimensions.</p>
          <div className="text-sm mb-3 bg-slate-50 rounded-xl p-3">
            <p className="mb-2">Raw hybrid {points(m.raw)} &rarr; adjusted {points(m.affinity)}. The five components below produce the raw score.</p>
            {(Object.keys(hybridWeights) as (keyof typeof hybridWeights)[]).map(k=>
              <div className="flex justify-between gap-2" key={k}>
                <span>{{shape:'Waveform shape',direction:'Direction',range:'Target ranges',core:'Defining traits',intensity:'Intensity similarity'}[k]} ({points(hybridWeights[k])}%)</span>
                <b>{points(m.parts[k])}/100</b>
              </div>)}
          </div>
          <p className="text-xs mb-2">Your scores below are unscaled. Range comparisons adjust for intensity.</p>
          {t.components.map(({axis,direction,weight})=>{
            const v=q[axis]
            const target=direction===0?.25:targetFor(weight)
            const fit=direction===0?Math.abs(v)<=target:v*direction*m.scale>=target
            return <div key={axis} className="border-t py-3 flex flex-wrap justify-between gap-1 text-sm">
              <div><b>{pole(axis,direction)}</b> {direction===0?'(within 25)':(direction===1?'+':'-')+points(target)}
                <div className="text-slate-600">{AXES[axis].name} &middot; {weight===1?'Defining':weight===.5?'Supporting':'Context'}</div></div>
              <div>{v===undefined?'Insufficient evidence':<><b>{v>0?'+':''}{points(v)}</b> &middot; {fit?'In range':v*direction<0?'Opposite direction':'Below target'}</>}</div>
            </div>
          })}
          <p className="text-sm my-3">{t.interpretation}</p>
          {t.sources.map(k=><a key={k} className="text-sm underline block mb-1" href={references[k].url}>{references[k].title}</a>)}
        </details>
      })}
    </section>}
    {sufficient&&<details className="rounded-xl border bg-white p-4">
      <summary className="font-semibold cursor-pointer">All 18 dimensions</summary>
      {Object.values(AXES).map(({id,name})=><div key={id} className="flex justify-between flex-wrap gap-2 border-t mt-2 pt-2 text-sm">
        <span>{name}</span><strong>{q[id]===undefined?'Insufficient evidence':pole(id,q[id])+' '+Math.abs(points(q[id]))}</strong>
      </div>)}
    </details>}
    <p className="text-sm">These profiles are editorial estimates. <Link className="underline" href="/methodology#expanded">See the definitions and scoring rules</Link></p>
  </section>
}
