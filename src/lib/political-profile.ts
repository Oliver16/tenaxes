import {AXES,type AxisId} from './instrument'
import {POLITICAL_PROFILES} from './political-families'
import {CLOSE_MARGIN,matchStrengthLabel,qualifiedScores,evaluateType} from './flavor-matcher'
import type {FlavorMatch} from './supabase'

export const PROFILE_MODEL='profiles-4.0-preview'
type Scores=Record<string,number>
type Evidence=Parameters<typeof qualifiedScores>[1]
export function rankProfiles(scores:Scores,coverage?:Evidence):FlavorMatch[]{
  const q=qualifiedScores(scores,coverage)
  const values=Object.values(q)
  if(values.length<12)return []
  const signal=Math.sqrt(values.reduce((s,v)=>s+v*v,0)/values.length)
  const matches:FlavorMatch[]=[]
  for(const t of POLITICAL_PROFILES){
    const fit=evaluateType(t,q,.25)
    if(!fit || fit.dimensions<8 || fit.affinity<.60)continue
    const aligned=t.components.filter(c=>c.direction && c.direction*q[c.axis]>=.20).length
    if(aligned<3)continue
    const peaks=t.components.filter(c=>c.direction && c.direction*q[c.axis]>=.4).length
    if(signal<.19 && peaks<2)continue
    if(t.components.some(c=>c.weight===.5 && c.direction*q[c.axis]<-.6))continue
    matches.push({
      model:PROFILE_MODEL,flavor_id:t.id,name:t.name,family:t.family,
      description:t.description,color:t.color,dimensions:fit.dimensions,
      affinity:fit.affinity,match_strength:matchStrengthLabel(fit.affinity)
    })
  }
  matches.sort((a,b)=>b.affinity-a.affinity || a.flavor_id.localeCompare(b.flavor_id))
  const leads=matches.filter(m=>matches[0].affinity-m.affinity<=CLOSE_MARGIN+1e-12)
  if(leads.length>1)for(const m of leads)m.close=true
  return matches
}

type Trait={name:string;axes:[AxisId,number][]}
const combinations:Trait[]=[
  {name:'Security realism',axes:[['F7',1],['C7',-1]]},
  {name:'Diplomatic restraint',axes:[['F7',-1],['C6',1]]},
  {name:'Collective defense',axes:[['F7',1],['C7',1]]},
  {name:'Military nonintervention',axes:[['F7',-1],['C7',-1]]},
  {name:'Green innovation',axes:[['C9',1],['C8',1]]},
  {name:'Ecological precaution',axes:[['C9',1],['C8',-1]]},
  {name:'Restorative civil liberties',axes:[['F3',1],['C3',1]]},
  {name:'Punishment and public order',axes:[['F3',-1],['C3',-1]]},
  {name:'Local self-government',axes:[['C4',1],['F6',-1]]},
  {name:'Constitutional representation',axes:[['F4',1],['F6',1]]},
  {name:'Expert-led reform',axes:[['F5',1],['F1',-1]]},
  {name:'Grassroots change',axes:[['F5',-1],['F1',1]]},
  {name:'Market redistribution',axes:[['C1',1],['C2',-1]]},
  {name:'Moral pluralism',axes:[['C11',1],['C3',1]]}
]
export const TENDENCIES:Trait[]=[...combinations,...Object.values(AXES).flatMap((a):Trait[]=>[
  {name:a.pole_negative,axes:[[a.id,-1]]},{name:a.pole_positive,axes:[[a.id,1]]}
])]

export function tendencies(scores:Scores,coverage?:Evidence){
  const q=qualifiedScores(scores,coverage)
  const values=Object.values(q)
  if(values.length<12)return []
  const energy=Math.sqrt(values.reduce((s,v)=>s+v*v,0)/values.length)
  const threshold=energy<.22?.50:.30
  const used=new Set<AxisId>()
  return TENDENCIES.map(t=>({...t,strength:Math.min(...t.axes.map(([id,sign])=>q[id]*sign))}))
    .filter(t=>t.strength>=threshold)
    .sort((a,b)=>b.strength-a.strength+.10*(b.axes.length-a.axes.length))
    .filter(t=>{
      if(t.axes.some(([id])=>used.has(id)))return false
      for(const [id] of t.axes)used.add(id)
      return true
    })
}
