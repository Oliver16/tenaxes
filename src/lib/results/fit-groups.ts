import type {WaveTrait} from './wave-reading'

export function fitGroups(traits:WaveTrait[]){
  const groups={agree:[] as WaveTrait[],oppose:[] as WaveTrait[],middle:[] as WaveTrait[],outside:[] as WaveTrait[],missing:[] as WaveTrait[]}
  for(const t of traits){
    if(!t.weight)groups.outside.push(t)
    else if(t.value===null||t.target===null)groups.missing.push(t)
    else if(t.target===0)groups[Math.abs(t.value)<=.25?'agree':'oppose'].push(t)
    else if(Math.round(Math.abs(t.value)*100)===0)groups.middle.push(t)
    else groups[t.value*t.target>0?'agree':'oppose'].push(t)
  }
  for(const rows of Object.values(groups))rows.sort((a,b)=>Math.abs(b.value??0)-Math.abs(a.value??0))
  return groups
}
