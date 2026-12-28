// Independent axes, fixed seed, four uniform draws per axis. No survey evidence gate.
import {hybridProfile} from '../src/lib/hybrid-profile.ts'
import {AXES} from '../src/lib/instrument.ts'
let seed=Number(process.argv[2]??41731)
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const values=[]
for(let i=0;i<30000;i++){
  const q=Object.fromEntries(Object.keys(AXES).map(id=>[id,(rand()+rand()+rand()+rand()-2)/2]))
  values.push(hybridProfile(q).matches[0]?.affinity??0)
}
values.sort((a,b)=>a-b)
console.log('No match',values.filter(n=>!n).length)
for(const p of [.25,.50,.75,.9,.95,.99])console.log(p,values[Math.floor(p*values.length)])
