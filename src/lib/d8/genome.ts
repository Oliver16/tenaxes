import {COMPARISON_VERSION,comparisonVersion,visiblePositions,isSharedPositions,readingsForVersion,VISIBLE_IDS,type SharedPositions} from '@/app/d8/genome-model'
import {isEdition} from './edition'
import {readCode} from './link-model'
export const tokenPattern=/^[a-f0-9]{64}$/
export const ids=VISIBLE_IDS
/** The bands of a shared link by chromosome, as its own edition arranged them. */
export const groupsOf=(version:string)=>readingsForVersion(version).chromosomes.map(c=>({name:c.name,ids:c.regions.flatMap(r=>r.bands)}))
export const groups=groupsOf(COMPARISON_VERSION)
export type Genome=SharedPositions
export const snapshot=visiblePositions
export function validGenome(x:unknown):x is Genome {
  if(!isSharedPositions(x)||Object.keys(x).length!==2)return false
  const set=readingsForVersion(x.version)
  return set.ids.every(id=>{
    const v=x.positions[id]
    if(v===null)return true
    const b=set.bands[id]
    if(typeof v==='number')return Object.values(b.map??{}).includes(v)
    const codes=v.split('|')
    return (b.multi||codes.length===1)&&[...new Set(codes)].sort().join('|')===v
  })
}
export function unpack(value:unknown, source?:unknown):Genome|null{
  const stored=value as {version?:string,key?:string,bands?:unknown}
  if(stored?.version!=='08.9')return null
  let version=stored.key
  // Older active links had no edition in the snapshot. Read only the
  // edition marker of the linked result, never its private answers.
  if(version===COMPARISON_VERSION && source && typeof source==='object' && 'edition' in source) {
    const e=source.edition
    if(e===null || (typeof e==='string' && isEdition(e))) version=comparisonVersion(e ?? undefined)
  }
  const g={version,positions:stored.bands}
  return validGenome(g)?g:null
}
/** What a friend sent: a comparison code, or a link to their results. Codes and links are told apart by their shape. */
export function parseInvite(input:string,origin:string){
  const s=input.trim()
  if(tokenPattern.test(s))return s
  const code=readCode(s)
  if(code)return code
  try{
    const url=new URL(s,origin)
    const match=/^\/d8\/[gr]\/([a-f0-9]{64})\/?$/.exec(url.pathname)
    return url.origin===origin&&match?match[1]:null
  }catch{return null}
}

