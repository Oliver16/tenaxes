import {buildModel, DISPLAY_KEY_VERSION, type BandValue} from '@/app/d8/model'
import {type Answers} from './bank'
import taxonomy from './taxonomy.json'

export const tokenPattern = /^[a-f0-9]{64}$/
export const ids = taxonomy.chromosomes.flatMap(c=>c.regions.flatMap(r=>r.bands))
export const groups = taxonomy.chromosomes.map(c=>({name:c.name,ids:c.regions.flatMap(r=>r.bands)}))
export type Genome = {version:'08.9';key:string;bands:Record<string,number|null>}
export function snapshot(answers:Answers):Genome {
  const {D}=buildModel(answers,{},'audited')
  // Never include responses, evidence, grades, account fields, unasked states or route history.
  const bands=Object.fromEntries(D.chars.map((c,i)=>[c.id,D.people[0].w[i][0]]))
  return {version:'08.9',key:DISPLAY_KEY_VERSION,bands}
}
export function validGenome(value:unknown):value is Genome {
  if(!value || typeof value!=='object')return false
  const g=value as Genome
  if(g.version!=='08.9'||g.key!==DISPLAY_KEY_VERSION||Object.keys(g).length!==3||
    !g.bands||typeof g.bands!=='object'||Array.isArray(g.bands)||Object.keys(g.bands).length!==ids.length)return false
  return ids.every(id=>{
    const v=g.bands[id]
    return v===null||(typeof v==='number'&&Number.isInteger(v)&&Math.abs(v)<=100)
  })
}
export function friendBands(g:Genome):BandValue[]{
  if(!validGenome(g))throw Error('Incompatible genome')
  return ids.map(id=>[g.bands[id],null,null,g.bands[id]===null?'notasked':'value'])
}
export function parseInvite(input:string,origin:string){
  const s=input.trim()
  if(tokenPattern.test(s))return s
  try{
    const url=new URL(s,origin)
    const match=/^\/d8\/g\/([a-f0-9]{64})\/?$/.exec(url.pathname)
    return url.origin===origin&&match?match[1]:null
  }catch{return null}
}
