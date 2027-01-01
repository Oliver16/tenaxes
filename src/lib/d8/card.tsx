import React from 'react'
import { ImageResponse } from 'next/og'
import { groupsOf, type Genome } from './genome'
import { shareFormats,type ShareFormat } from '@/lib/sharing/model'
import { imageHeaders } from '@/lib/sharing/card'

import { readingsForVersion } from '@/app/d8/genome-model'
const palette=['#3f3c55','#a9a5c0','#6b6788','#cdc9df','#55516f','#8d89a8','#2b2940','#bdb9d2','#77739a','#e0ddec']
function color(codes:string[]|undefined,v:string|number|null){
  if(v===null)return '#323953'
  if(typeof v==='string'){
    return palette[(codes??[]).indexOf(v)%palette.length]||palette[0]
  }
  const stops=[[0,163,155],[26,143,224],[89,57,223],[214,51,154]]
  const t=(v+100)*3/200,i=Math.min(2,Math.floor(t)),w=.16+.84*Math.pow(Math.abs(v)/100,.85)
  return 'rgb('+[236,234,244].map((p,k)=>Math.round(p+(stops[i][k]+(stops[i+1][k]-stops[i][k])*(t-i)-p)*w)).join(',')+')'
}
export function GenomeCard({g,format}:{g:Genome;format:ShareFormat}){
  const tall=format==='story'
  const {width,height}=shareFormats[format]
  const groups=groupsOf(g.version), {bands}=readingsForVersion(g.version)
  const n=Math.max(...groups.map(c=>c.ids.length))
  const h=tall?900:290
  const step=(width-160)/groups.length
  return <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:'#0b1025',color:'#fff',padding:tall?'110px 80px':'46px 80px',width,height}}>
    <div style={{display:'flex',fontSize:tall?45:26,letterSpacing:5,color:'#7deadd'}}>POLYAXIS</div>
    <div style={{display:'flex',fontSize:tall?98:64,fontWeight:700,letterSpacing:-3}}>My political genome</div>
    <svg width={width-160} height={h} viewBox={'0 0 '+(width-160)+' '+h}>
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
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:tall?39:27,color:'#d8def6'}}><span>Where do we agree?</span><span style={{color:'#7deadd'}}>polyaxis.org</span></div>
  </div>
}
export function renderGenome(g:Genome,format:ShareFormat){
  return new ImageResponse(<GenomeCard g={g} format={format}/>,{...shareFormats[format],headers:imageHeaders})
}
