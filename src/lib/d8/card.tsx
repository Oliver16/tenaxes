import React from 'react'
import { ImageResponse } from 'next/og'
import { groups, type Genome } from './genome'
import { shareFormats,type ShareFormat } from '@/lib/sharing/model'
import { imageHeaders } from '@/lib/sharing/card'

const hue=['#43e3ca','#75abff','#ac91ff','#f9a8ca','#ffc77a','#7be3a9','#58d0fc','#b6a5ff','#ff9476']
export function GenomeCard({g,format}:{g:Genome;format:ShareFormat}){
  const tall=format==='story'
  const {width,height}=shareFormats[format]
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
          const v=g.bands[id]
          const length=step*(v===null?0.3:0.38+0.44*Math.abs(v)/100)
          return <rect key={id} x={(i+0.5)*step-length/2} y={start+j*gap} rx={gap*0.25} width={length} height={gap*0.8}
            fill={v===null?'#323953':hue[i]} opacity={v===null?1:v<0?0.55:1}/>
        })}</g>
      })}
    </svg>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:tall?39:27,color:'#d8def6'}}><span>Where do we agree?</span><span style={{color:'#7deadd'}}>polyaxis.org</span></div>
  </div>
}
export function renderGenome(g:Genome,format:ShareFormat){
  return new ImageResponse(<GenomeCard g={g} format={format}/>,{...shareFormats[format],headers:imageHeaders})
}
