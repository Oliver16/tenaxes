'use client'

import {useState} from 'react'
import {AXES,type AxisId} from '@/lib/instrument'
import {references} from '@/lib/archetype-sources'
import {traceTotals,type AuditData} from '@/lib/results/profile-audit'
import {signed} from '@/lib/results/wave'

const readings:Record<AxisId,[string,string]>={
  C1:['public control over production and investment','competition and decentralized prices'],
  C2:['redistribution and economic security','private ownership and keeping earnings'],
  C3:['giving authorities more power to prevent harm','protecting personal freedoms and limiting state interference'],
  C4:['consistent national rules','local decision-making and experimentation'],
  C5:['preserving inherited social norms','revising inherited norms and accepting new social arrangements'],
  C6:['special obligations to the people closest to us','giving people equal consideration regardless of group membership'],
  C7:['retaining national control over policy','accepting binding international rules'],
  C8:['precautions before adopting new technology','faster adoption and experimentation'],
  C9:['evaluating nature primarily by its value to people','protecting ecosystems for their own sake'],
  C10:['moral standards that hold across contexts','the role of circumstances and culture in moral judgments'],
  C11:['one overarching moral framework','multiple legitimate values that can conflict'],
  F1:['gradual reform and testing changes first','structural change despite disruption'],
  F2:['confidence in established institutions','independent scrutiny of institutions'],
  F3:['punishment proportional to wrongdoing','repairing harm and reintegration'],
  F4:['the final say of elected majorities','constitutional checks on majority power'],
  F5:['voters or elected officials retaining decision authority','delegating decisions to specialists'],
  F6:['direct votes on public decisions','deliberation by elected representatives'],
  F7:['restraint in the use of military force','deterrence and readiness to use force']
}
const labels=['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']
const format=(n:number)=>Number(n.toFixed(3))

export default function AxisAudit({axis,audit,profile,who,original,percent}:{
  axis:AxisId;audit:AuditData;profile:string;who:string;original:number|null;percent:number
}){
  const [index,select]=useState(0)
  const def=audit.definitions[profile]
  const trait=def?.traits[axis]
  const items=audit.questions[axis]??[]
  const {answered,net,weight,score}=traceTotals(items)
  const current=items[index]??items[0]
  const meta=AXES[axis]
  const role=(w:number)=>w===1?'defining':w===.5?'supporting':'contextual'
  const origin=trait?.origin==='family'?'family':'variant'
  const matches=score!==null&&original!==null&&Math.abs(score-original)<.0001
  return <details className="mt-3 rounded-xl bg-slate-50 border p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Why this score on {meta.name}?</summary>
    <div className="space-y-3 pt-3">
      <h4 className="font-semibold text-teal-800">{profile} &middot; {trait?trait.target===0?'Middle range':signed(trait.target):'Unspecified'}</h4>
      {trait?<><p>The {trait.from} {origin} treats this as a {role(trait.weight)} trait ({trait.weight}x base weight). {trait.reason}</p>
        <p>{trait.target===0?'The profile explicitly requires an economically mixed position. Its outer limits are -25 and +25, with a tighter limit for low-intensity profiles.':
          <>On this dimension that means favoring {readings[axis][trait.target>0?1:0]}. Polyaxis sets {role(trait.weight)} targets at {Math.round(Math.abs(trait.target)*100)} points from the middle.</>}</p>
        {trait.override&&<p>This variant overrides the family setting of {trait.override.pole} ({trait.override.weight}x).</p>}
        <p>These targets are editorial estimates. The archetype has no questionnaire answers. The readings below explain the tradition and do not establish the numerical target.</p>
        <details><summary className="cursor-pointer">Concept references ({def.sources.length})</summary>
          {def.sources.map(key=>{const ref=references[key as keyof typeof references];return <a className="block underline my-1" href={ref.url} key={key}>{ref.title}</a>})}
        </details>
      </>:<p>This archetype takes no position on this dimension. Your score here has zero weight in its fit.</p>}
      <h4 className="border-t pt-3 font-semibold text-violet-800">{who} &middot; {original===null?'Insufficient coverage':signed(original)} at full intensity</h4>
      {audit.illustrative?<p>This fictional voter uses hand-set scores. The items below illustrate what this dimension measures.</p>:
        <><p>{answered} of {items.length} questions contributed. Each answer from -2 to +2 is multiplied by its direction and effective weight. Neutral adds weight. Skips and unsure answers add none.</p>
        {score!==null&&<p className="font-mono">{format(net)} / (2 &times; {format(weight)}) &times; 100 = {signed(score)}</p>}
        {original!==null&&!matches&&<p>These question records do not reproduce the saved score. The chart retains the saved value.</p>}</>}
      {percent!==100&&<p>The intensity slider currently shows {percent}% of the original score before any shape adjustment.</p>}
      {current&&<div className="rounded-lg border bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b>Bank {audit.bank??'unknown'} &middot; Question {current.id}</b>
          <span><button type="button" aria-label="Previous question" disabled={!index} onClick={()=>select(index-1)} className="p-2 disabled:opacity-30">&larr;</button>
          {index+1} / {items.length}
          <button type="button" aria-label="Next question" disabled={index>=items.length-1} onClick={()=>select(index+1)} className="p-2 disabled:opacity-30">&rarr;</button></span>
        </div>
        <p className="my-2">{current.prompt}</p>
        <p>Agreement moves toward <b>{current.key>0?meta.pole_positive:meta.pole_negative}</b>. Disagreement moves toward {current.key>0?meta.pole_negative:meta.pole_positive}.</p>
        <p className="text-xs mt-2">{current.kind} &middot; {current.role} &middot; direction {current.key>0?'+1':'-1'} &middot; weight {format(current.weight)}</p>
        {!audit.illustrative&&<p className="mt-2"><b>{current.response===null?current.skipped?'Skipped':'Unsure':labels[current.response+2]}</b> &middot; {current.response===null?'Excluded':<>{current.response} &times; {current.key} &times; {format(current.weight)} = {format(current.response*current.key*current.weight)} weighted points</>}</p>}
      </div>}
    </div>
  </details>
}
