import type {QuestionWithLinks} from '../database.types'
import {effectiveScoreLinks} from '../scorer'
import {AXES,type AxisId} from '../instrument'
import {targetFor} from '../flavor-matcher'
import type {PoliticalProfile} from '../political-families'

export type QuestionTrace={
  id:number;prompt:string;key:number;weight:number;role:string;kind:string
  response:number|null;skipped:boolean
}

export function questionTrace(questions:QuestionWithLinks[],answers?:Record<number,number|null>){
  const byAxis:Record<string,QuestionTrace[]>={}
  for(const question of questions){
    for(const {link,effectiveWeight} of effectiveScoreLinks(question)){
      const items=byAxis[link.axis_id]??=[]
      items.push({id:question.id,prompt:question.text,kind:question.question_type,
        role:link.role,key:link.axis_key,weight:effectiveWeight,
        response:answers?.[question.id]??null,skipped:answers?.[question.id]===undefined})
    }
  }
  return byAxis
}

export function traceTotals(items:QuestionTrace[]){
  let net=0,weight=0,answered=0
  for(const item of items){
    if(item.response===null)continue
    answered++
    net+=item.response*item.key*item.weight
    weight+=item.weight
  }
  return {answered,net,weight,score:weight?net/(2*weight):null}
}

export function targetTrace(t:PoliticalProfile,axis:AxisId){
  const trait=t.components.find(c=>c.axis===axis)
  if(!trait)return null
  const source=t.attribution[axis]!
  const pole=(d:number)=>d===0?'middle':d>0?AXES[axis].pole_positive:AXES[axis].pole_negative
  return {
    origin:source.origin,
    from:source.origin==='family'?t.family:t.name,
    reason:source.origin==='family'?t.rationale:t.description,
    target:trait.direction*targetFor(trait.weight),
    weight:trait.weight,
    override:source.replaces?{pole:pole(source.replaces.direction),weight:source.replaces.weight}:null
  }
}
export type AuditData={
  bank:string|null
  questions:ReturnType<typeof questionTrace>
  illustrative:boolean
  definitions:Record<string,{
    sources:string[]
    traits:Partial<Record<AxisId,ReturnType<typeof targetTrace>>>
  }>
}
