import {FLAVOR_ARCHETYPES} from '../instrument'
import type {Dimension} from './wave'

// These synthetic examples illustrate the matcher and never enter survey results.
export function demoProfiles(axes:Dimension[]){
  return FLAVOR_ARCHETYPES.map((type,i)=>axes.map(({axis_id},j)=>{
    const part=type.components.find(c=>c.axis===axis_id)
    return part?.direction?part.direction*Math.round(55+32*part.weight):((i*17+j*37+i*j*7)%93)-46
  }))
}
