import type {AxisId} from '../instrument'

export type WaveTrait={axis:AxisId;value:number|null;target:number|null;weight:number}

const topics:Record<AxisId,string>={
  C1:'who guides the economy', C2:'redistribution and property rights',
  C3:'civil liberties and public order', C4:'local control', C5:'cultural change',
  C6:'obligations to people outside your community', C7:'national sovereignty',
  C8:'new technology', C9:'the value of nature', C10:'whether moral rules are universal',
  C11:'whether different values can be equally valid', F1:'the pace of reform',
  F2:'trust in institutions', F3:'punishment and rehabilitation', F4:'limits on majority rule',
  F5:'the role of experts', F6:'direct voting versus elected representation', F7:'military force'
}

export function waveReading(traits:WaveTrait[],scale:number,who:string){
  const directional=traits.filter(c=>c.value!==null && c.target!==null && c.target!==0)
  const same=directional.filter(c=>c.value!*c.target!>0).length
  const opposite=directional.filter(c=>c.value!*c.target!<0)
    .sort((a,b)=>Math.abs(b.value!)-Math.abs(a.value!))[0]
  const change=Math.round(100/scale)-100
  const subject=who==='You'?'Your scores':who==='Sample'?'The sample scores':who+'’s scores'
  const strength=Math.abs(change)<5?'about as far from the middle as the archetype’s':
    'about '+Math.abs(change)+'% '+(change<0?'closer to':'farther from')+' the middle than the archetype’s'
  const detail=opposite
    ? ' The two profiles lean in opposite directions on '+topics[opposite.axis]+'.'
    : same<directional.length?' The rest fall in the middle.':''
  return {axis:opposite?.axis,text:subject+' lean the same way as the archetype on '+same+' of '+directional.length+
    ' issues where it takes a side. Overall, those scores are '+strength+'.'+detail}
}

export function sharedAndDistinct(group:{traits:WaveTrait[]}[]){
  const aligned=group.map(m=>m.traits.filter(t=>t.value!==null && t.target!==null && t.value*t.target>0)
    .sort((a,b)=>b.weight-a.weight||Math.abs(b.value!)-Math.abs(a.value!)))
  const shared=aligned[0]?.find(t=>aligned.every(row=>row.some(c=>c.axis===t.axis)))
  const highlights=aligned.map((row,i)=>{
    const stronger=row.find(t=>group.every((other,j)=>i===j||
      t.weight>(other.traits.find(c=>c.axis===t.axis)?.weight??0)))
    return {trait:stronger??row.find(t=>t.axis!==shared?.axis)??shared,distinct:!!stronger}
  })
  return {shared,highlights}
}
