import { ImageResponse } from 'next/og'
import { BANDS, SUBJECTS } from '@/lib/d8/bands'
import Logo from '@/components/Logo'
import { logo, logoColors } from '@/components/logo-paths'
export const runtime = 'edge'
export function GET() {
  return new ImageResponse(<div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',background:'#17152d',color:'#faf8f3',width:'100%',height:'100%',padding:'72px 78px',position:'relative'}}>
    <svg viewBox="2.93 2.93 42.14 42.14" width="430" height="430" style={{position:'absolute',right:72,top:100}}>
      <path fill={logoColors.dark.back} d={logo.back}/>
      <path fill={logoColors.dark.front} d={logo.front}/>
    </svg>
    {Logo({height:92,on:'dark'})}
    <div style={{display:'flex',flexDirection:'column'}}>
      <div style={{display:'flex',flexDirection:'column',fontSize:80,fontWeight:700,letterSpacing:-4,lineHeight:1.05}}><span>Map your</span><span>political beliefs</span></div>
      <div style={{display:'flex',marginTop:26,fontSize:33,color:'#c9c5e4'}}>{BANDS + ' positions across ' + SUBJECTS + ' subjects'}</div>
    </div>
  </div>,{width:1200,height:630,headers:{'Cache-Control':'public,max-age=86400'}})
}
