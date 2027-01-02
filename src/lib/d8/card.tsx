import React from 'react'
import { ImageResponse } from 'next/og'
import { groupsOf, type Genome } from './genome'
import { shareFormats,type ShareFormat } from '@/lib/sharing/model'
import { imageHeaders } from '@/lib/sharing/card'
import Logo from '@/components/Logo'

import { readingsForVersion } from '@/app/d8/genome-model'
import type { StoryCard, StoryChromosome, StoryLabel, StoryMatch, StoryTension } from '@/app/d8/story'
const palette=['#3f3c55','#a9a5c0','#6b6788','#cdc9df','#55516f','#8d89a8','#2b2940','#bdb9d2','#77739a','#e0ddec']
const ink='#0b1025', soft='#d8def6', quiet='#a5add0', teal='#7deadd'
const accents=['#7deadd','#86c0ff','#b9a5ff','#ff9ad2','#e0ddec']
function color(codes:string[]|undefined,v:string|number|null){
  if(v===null)return '#323953'
  if(typeof v==='string'){
    return palette[(codes??[]).indexOf(v)%palette.length]||palette[0]
  }
  const stops=[[0,163,155],[26,143,224],[89,57,223],[214,51,154]]
  const t=(v+100)*3/200,i=Math.min(2,Math.floor(t)),w=.16+.84*Math.pow(Math.abs(v)/100,.85)
  return 'rgb('+[236,234,244].map((p,k)=>Math.round(p+(stops[i][k]+(stops[i+1][k]-stops[i][k])*(t-i)-p)*w)).join(',')+')'
}
const first=(v:Genome['positions'][string])=>typeof v==='string'?v.split('|')[0]:v

/** The whole genome, one column for each chromosome. */
function strips(g:Genome,width:number,h:number){
  const groups=groupsOf(g.version), {bands}=readingsForVersion(g.version)
  const n=Math.max(...groups.map(c=>c.ids.length))
  const step=width/groups.length
  return <svg width={width} height={h} viewBox={'0 0 '+width+' '+h}>
      {groups.map((group,i)=>{
        const gap=h/n
        const start=(h-gap*group.ids.length)/2
        return <g key={i}>{group.ids.map((id,j)=>{
          const v=g.positions[id]
          const parts=typeof v==='string'?v.split('|'):[v]
          const length=step*.8/parts.length
          return parts.map((p,k)=><rect key={id+'-'+k} x={(i+.1)*step+k*length} y={start+j*gap}
            rx={gap*.15} width={length} height={gap*.8} fill={color(bands[id].codes,p)}/>)
        })}</g>
      })}
    </svg>
}
/** The genome laid flat and dimmed, with the bands one match was read from standing out of it. */
function trace(g:Genome,lit:number[],width:number,h:number){
  const groups=groupsOf(g.version), {bands,ids}=readingsForVersion(g.version)
  const space=5, unit=(width-space*(groups.length-1))/ids.length
  const starts:number[]=[], at:number[]=[]
  let n=0,x=0
  for(const group of groups){starts.push(x);for(let k=0;k<group.ids.length;k++)at[n++]=x+k*unit;x+=group.ids.length*unit+space}
  return <svg width={width} height={h} viewBox={'0 0 '+width+' '+h}>
    {groups.map((group,i)=><rect key={i} x={starts[i]} y={h*.38} width={group.ids.length*unit} height={h*.24} rx={h*.12} fill="#252c4d"/>)}
    {lit.filter(i=>i in at).map(i=><rect key={'b'+i} x={Math.min(width-9,Math.max(0,at[i]-3.5))} y={0} width={9} height={h} rx={3} fill={color(bands[ids[i]].codes,first(g.positions[ids[i]]))}/>)}
  </svg>
}
const gradeWords={full:'Full match',qualified:'Qualified match'}
const footer=()=><div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:27,color:soft}}><span>Where do we agree?</span><span style={{color:teal}}>polyaxis.org</span></div>
// Instagram draws over the top and bottom of a story, so nothing sits there. The image renderer lays a fragment out as
// a row, so the parts come as an array.
const frame=(parts:React.ReactNode[])=><div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:ink,color:'#fff',padding:'200px 80px 250px',...shareFormats.story}}>
  {Logo({height:72,on:'dark'})}
  {parts.map((part,i)=><div key={i} style={{display:'flex',flexDirection:'column'}}>{part}</div>)}
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:39,color:soft}}>
    <span>Where do you stand?</span>
    <span style={{border:'3px solid '+teal,borderRadius:60,padding:'14px 34px',color:teal}}>polyaxis.org</span>
  </div>
</div>
const heading=(text:string,note?:string)=><div style={{display:'flex',flexDirection:'column'}}>
  <div style={{display:'flex',fontSize:92,letterSpacing:-3,lineHeight:1.08}}>{text}</div>
  {note&&<div style={{display:'flex',marginTop:20,fontSize:36,lineHeight:1.35,color:quiet}}>{note}</div>}
</div>

/** One line for each label, longest names smallest, so that five of them always fit. */
function names(labels:StoryLabel[],size:number){
  return <div style={{display:'flex',flexDirection:'column'}}>{labels.map((m,i)=>
    <div key={m.name} style={{display:'flex',flexDirection:'column',marginTop:i?size*.34:0}}>
      <span style={{fontSize:size,lineHeight:1.12,letterSpacing:-size*.02,color:accents[i%accents.length]}}>{m.name}</span>
      {m.grade==='qualified'&&<span style={{fontSize:size*.52,lineHeight:1.3,color:quiet}}>{gradeWords.qualified}</span>}
    </div>)}</div>
}

export function GenomeCard({g,format,labels=[]}:{g:Genome;format:ShareFormat;labels?:StoryLabel[]}){
  const {width,height}=shareFormats[format]
  if(format==='story'){
    const top=labels.slice(0,3)
    return frame([
      heading('My political genome'),
      strips(g,width-160,top.length?720:900),
      ...(top.length?[names(top,top.some(m=>m.name.length>30)?46:56)]:[]),
    ])
  }
  if(!labels.length)return <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:ink,color:'#fff',padding:'46px 80px',width,height}}>
    {Logo({height:50,on:'dark'})}
    <div style={{display:'flex',fontSize:64,letterSpacing:-3}}>My political genome</div>
    {strips(g,width-160,290)}
    {footer()}
  </div>
  const dense=labels.length>3||labels.some(m=>m.name.length>26)
  return <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:ink,color:'#fff',padding:'46px 64px',width,height}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>{Logo({height:50,on:'dark'})}<span style={{fontSize:30,color:soft}}>My political genome</span></div>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
      <div style={{display:'flex',width:440}}>{names(labels,dense?33:44)}</div>
      {strips(g,590,390)}
    </div>
    {footer()}
  </div>
}

function MatchesCard({g,matches}:{g:Genome;matches:StoryMatch[]}){
  if(!matches.length)return frame([
    heading('No label fits me','My answers do not match any one political profile. This is my genome instead.'),
    strips(g,920,820),
  ])
  const roomy=matches.length<4
  return frame([
    heading(matches.length>1?'Some of my matches':'One of my matches'),
    <div key="matches" style={{display:'flex',flexDirection:'column'}}>{matches.map((m,i)=>{
      const size=(roomy?76:56)*(m.name.length>30?.72:m.name.length>24?.86:1)
      return <div key={m.id} style={{display:'flex',flexDirection:'column',marginTop:i?(roomy?76:34):0}}>
        <span style={{fontSize:size,lineHeight:1.12,letterSpacing:-size*.025,color:accents[i%accents.length]}}>{m.name}</span>
        <span style={{fontSize:30,lineHeight:1.4,marginBottom:14,color:quiet}}>{gradeWords[m.grade]+' · '+m.kind}</span>
        {trace(g,m.bands,920,roomy?64:46)}
      </div>})}
    </div>,
    <div key="note" style={{display:'flex',fontSize:30,lineHeight:1.35,color:quiet}}>Each line is one of my answers behind the match.</div>,
  ])
}

function TensionCard({pair}:{pair:StoryTension}){
  const long=Math.max(pair.left.question.length,pair.right.question.length)
  const size=long>330?30:long>230?34:40
  const side=(s:StoryTension['left'],accent:string)=><div style={{display:'flex',flexDirection:'column',background:'#161d3c',borderRadius:28,borderLeft:'10px solid '+accent,padding:'36px 40px'}}>
    <span style={{fontSize:size,lineHeight:1.36,color:soft}}>{s.question}</span>
    <span style={{marginTop:22,fontSize:s.answer.length>60?40:54,lineHeight:1.16,letterSpacing:-1,color:accent}}>{s.answer}</span>
  </div>
  return frame([
    heading('Where I pull two ways'),
    <div key="pair" style={{display:'flex',flexDirection:'column'}}>
      {side(pair.left,accents[0])}
      <div style={{display:'flex',height:32}}/>
      {side(pair.right,accents[3])}
    </div>,
  ])
}

function ChromosomeCard({g,chromosome:c}:{g:Genome;chromosome:StoryChromosome}){
  const ids=groupsOf(g.version)[c.index].ids, {bands,index}=readingsForVersion(g.version)
  const height=c.name.length>21?860:940, gap=height/ids.length
  const shown=c.ends.slice(0,6)
  return frame([
    heading(c.name,'My answers sit at the far end of the scale on '+c.ends.length+' of '+c.of+' beliefs here.'),
    <div key="chromosome" style={{display:'flex',alignItems:'center'}}>
      <svg width={250} height={height} viewBox={'0 0 250 '+height}>{ids.map((id,j)=>{
        const v=g.positions[id], far=c.ends.some(([b])=>b===index[id])
        const parts=typeof v==='string'?v.split('|'):[v], length=(far?250:190)/parts.length
        return parts.map((p,k)=><rect key={id+'-'+k} x={k*length} y={j*gap} width={length} height={gap*.8} rx={gap*.15} fill={color(bands[id].codes,p)}/>)
      })}</svg>
      <div style={{display:'flex',flexDirection:'column',width:610,marginLeft:60}}>{shown.map(([band,belief,answer],i)=>
        <div key={band} style={{display:'flex',flexDirection:'column',marginTop:i?32:0}}>
          <span style={{fontSize:30,lineHeight:1.3,color:quiet}}>{belief}</span>
          <span style={{fontSize:answer.length>40?36:44,lineHeight:1.2,letterSpacing:-.5,color:'#fff'}}>{answer.charAt(0).toUpperCase()+answer.slice(1)}</span>
        </div>)}</div>
    </div>,
  ])
}

const draw=(card:React.ReactElement,format:ShareFormat)=>new ImageResponse(card,{...shareFormats[format],headers:imageHeaders})
export function renderGenome(g:Genome,format:ShareFormat,labels?:StoryLabel[]){
  return draw(<GenomeCard g={g} format={format} labels={labels}/>,format)
}
export type CardContent={matches:StoryMatch[];tension?:StoryTension;chromosome?:StoryChromosome}
/** One card of the story, or null when this result has nothing to put on it. */
export function renderStory(g:Genome,card:StoryCard,{matches,tension,chromosome}:CardContent){
  if(card==='matches')return draw(<MatchesCard g={g} matches={matches}/>,'story')
  if(card==='tension')return tension?draw(<TensionCard pair={tension}/>,'story'):null
  if(card==='chromosome')return chromosome?draw(<ChromosomeCard g={g} chromosome={chromosome}/>,'story'):null
  return renderGenome(g,'story',matches)
}
