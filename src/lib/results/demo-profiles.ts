import {POLITICAL_PROFILES} from '../political-families'
import type {Dimension} from './wave'

// These synthetic examples illustrate the matcher and never enter survey results.
export function demoProfiles(axes:Dimension[]){
  return POLITICAL_PROFILES.map((type,i)=>axes.map(({axis_id},j)=>{
    const part=type.components.find(c=>c.axis===axis_id)
    return part?part.direction*(part.weight===1?78:part.weight===.5?52:39):((i*17+j*37+i*j*7)%25)-12
  }))
}
