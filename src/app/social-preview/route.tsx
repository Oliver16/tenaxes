import { ImageResponse } from 'next/og'
export const runtime = 'edge'
export function GET() {
  const colors = ['#19c8bb','#74e4d6','#a49cf9','#8674ed','#ffb67d','#f27996']
  return new ImageResponse(<div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:'#17152d',color:'#faf8f3',width:'100%',height:'100%',padding:'64px 78px'}}>
    <div style={{display:'flex',alignItems:'center',fontSize:48,fontWeight:700,letterSpacing:-2}}>
      {[26,40,52,40,26].map((height,i)=><div key={i} style={{height,width:9,borderRadius:8,background:i<3?'#39e5db':'#8896ff',marginRight:i===4?24:5,marginTop:i*5-10}}/>)}Polyaxis
    </div>
    <div style={{display:'flex',alignItems:'center',height:218}}>
      {Array.from({length:54},(_,i)=><div key={i} style={{width:13,marginRight:6,borderRadius:9,height:28+Math.round(165*Math.abs(Math.sin(i*.23)*Math.cos(i*.085))),background:colors[Math.floor(i/9)]}}/>)}
    </div>
    <div style={{display:'flex',fontSize:77,fontWeight:700,letterSpacing:-4}}>Map your political beliefs</div>
    <div style={{display:'flex',fontSize:33,color:'#c9c5e4'}}>412 positions across 18 subjects</div>
  </div>,{width:1200,height:630,headers:{'Cache-Control':'public,max-age=86400'}})
}
