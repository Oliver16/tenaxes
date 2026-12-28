import type {QuestionContribution} from './database.types'
import {qualifiedScores, targetFor, CLOSE_MARGIN, matchStrengthLabel} from './flavor-matcher'
import {POLITICAL_PROFILES, type PoliticalProfile} from './political-families'

type Scores = Record<string,number>
type Coverage = Parameters<typeof qualifiedScores>[1]
export const hybridWeights = {shape:.40,direction:.20,range:.20,core:.15,intensity:.05}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const rms=(values:number[])=>Math.sqrt(values.reduce((s,x)=>s+x*x,0)/Math.max(1,values.length))

// Compare the squared keyed sum with the energy expected from independent
// random signs at the same answer magnitudes. Cap each axis so a single
// highly consistent issue cannot qualify the entire questionnaire.
export function responseEvidence(rows:QuestionContribution[]){
  const axes:Record<string,{sum:number,energy:number,absolute:number}>={}
  const choices=new Set<number>()
  for(const row of rows){
    choices.add(row.response_value)
    for(const {axis_id,normalized_contribution:x} of row.contributions){
      const a=axes[axis_id]??={sum:0,energy:0,absolute:0}
      a.sum+=x
      a.energy+=x*x
      a.absolute+=Math.abs(x)
    }
  }
  return {varied:choices.size>1, axes:Object.fromEntries(Object.entries(axes).map(([id,a])=>[id,{
    signal:a.energy?Math.min(6,a.sum*a.sum/a.energy):0,
    coherence:a.absolute?Math.abs(a.sum)/a.absolute:0
  }]))}
}
type Evidence=ReturnType<typeof responseEvidence>

function compare(t:PoliticalProfile,q:Scores,quality:Scores,amplitude:number){
  let available=0,defined=0,weight=0,dot=0,x2=0,y2=0,dimensions=0,positive=0
  const traits=[]
  for(const c of t.components){
    const raw=q[c.axis]
    defined+=c.weight
    if(raw===undefined){
      if(c.weight===1)return
      continue
    }
    // A measured central position is an interval. Inside it the residual
    // is zero. A dominant economic axis cannot become centrist by scaling.
    if(!c.direction && Math.abs(raw)>Math.min(.25,1.25*amplitude))return
    const x=c.direction?raw:0
    const d=x*c.direction
    if(c.weight===1){
      if(d<-.25*amplitude)return
      if(d>=.35*amplitude)positive++
    }
    const w=c.weight*quality[c.axis]
    const y=c.direction*targetFor(c.weight)
    dot+=w*x*y
    x2+=w*x*x
    y2+=w*y*y
    weight+=w
    available+=c.weight
    dimensions++
    traits.push({x,y,w,required:c.weight===1})
  }
  if(dimensions<8||available<.75*defined||positive<2||!x2||!y2||dot<=0)return
  const magnitude=Math.sqrt(x2/weight)
  const target=Math.sqrt(y2/weight)
  const shape=clamp(dot/Math.sqrt(x2*y2))
  let alignment=0,loss=0,coreSum=0,coreWeight=0
  for(const {x,y,w,required} of traits){
    // Rescale for shape only. Never change the respondent's stored scores.
    const scaled=x*target/magnitude
    const signed=scaled*Math.sign(y)
    const gap=y===0?Math.max(0,Math.abs(x)-.25):Math.max(0,Math.abs(y)-signed)
    const credit=y===0?1:clamp(.5+signed/.5)
    alignment+=w*credit
    loss+=w*gap*gap
    if(required){
      coreWeight+=w
      coreSum+=w*(y===0?1:clamp(signed/Math.abs(y)))
    }
  }
  const parts={shape,direction:alignment/weight,range:clamp(1-Math.sqrt(loss/weight)),
    core:coreSum/coreWeight,intensity:clamp(1-Math.abs(magnitude-target))}
  const affinity=(Object.keys(parts) as (keyof typeof parts)[]).reduce((v,k)=>v+parts[k]*hybridWeights[k],0)
  if(affinity<.60)return
  return {flavor_id:t.id,name:t.name,family:t.family,description:t.description,color:t.color,dimensions,
    model:'hybrid-preview',affinity,match_strength:matchStrengthLabel(affinity),parts,scale:target/magnitude,close:false}
}

export function hybridProfile(scores:Scores,coverage?:Coverage,evidence?:Evidence){
  const q=qualifiedScores(scores,coverage)
  const ids=Object.keys(q)
  const amplitude=rms(Object.values(q))
  const quality:Scores={}
  const fraction=new Map(coverage?.map(c=>[c.axis_id,c.coverage]))
  let support=0
  for(const id of ids){
    const e=evidence?.axes[id]
    support+=e?.signal??0
    quality[id]=(.5+.5*(fraction.get(id)??1))*(e?.coherence===undefined?1:.65+.35*e.coherence)
  }
  const signal=support/Math.max(1,ids.length)
  const reason=ids.length<12?'coverage':amplitude<.015?'flat':
    evidence&&(!evidence.varied||signal<2.25)?'noise':null
  const matches:NonNullable<ReturnType<typeof compare>>[]=[]
  if(!reason){
    for(const t of POLITICAL_PROFILES){
      const m=compare(t,q,quality,amplitude)
      if(m)matches.push(m)
    }
    matches.sort((a,b)=>b.affinity-a.affinity||a.flavor_id.localeCompare(b.flavor_id))
    const leads=matches.filter(m=>matches[0].affinity-m.affinity<=CLOSE_MARGIN+1e-12)
    if(leads.length>1)for(const m of leads)m.close=true
  }
  const evidenceLevel=!evidence?'Illustration':reason?'Insufficient':signal<3?'Limited':signal<4?'Moderate':'High'
  return {matches,reason,amplitude,signal:evidence?signal:null,eligible:ids.length,evidenceLevel}
}
