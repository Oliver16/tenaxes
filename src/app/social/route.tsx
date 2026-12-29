import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export function GET() {
  return new ImageResponse(
    <div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',background:'#17162b',color:'#faf9f6',padding:'70px 80px',justifyContent:'space-between'}}>
      <div style={{display:'flex',fontSize:44}}>Polyaxis</div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        {[58,99,138,82,59,105,171,158,120,58,87,130,185,105,82,120,66,46].map((height,i)=>
          <div key={i} style={{height,width:30,borderRadius:16,background:i<10?'#39e5db':'#938aff'}}/>)}
      </div>
      <div style={{display:'flex',fontSize:80,letterSpacing:-4}}>Your politics, under pressure.</div>
      <div style={{display:'flex',fontSize:34,color:'#bdb7ff'}}>Political compass test across 18 dimensions</div>
    </div>, {width:1200,height:630, headers:{'Cache-Control':'public, max-age=86400'}})
}
