const {sin,cos}=Math

export function signal(ctx:CanvasRenderingContext2D,w:number,h:number,t:number,focus:number,scores:(number|null)[]){
  const gap=w/scores.length
  const grad=ctx.createLinearGradient(0,0,w,0)
  const colors=['#008b91','#007aea','#5d30fc','#9930ec','#ec3985']
  colors.forEach((c,i)=>grad.addColorStop(i/4,c))
  const line=(x:number)=>{
    const idx=Math.max(0,Math.min(scores.length-1,x/gap-.5)),i=Math.floor(idx)
    const s=idx-i, smooth=s*s*(3-2*s)
    const a=scores[i],b=scores[Math.min(i+1,scores.length-1)]
    if(a===null||b===null)return null
    return h*(.5-.39*((1-smooth)*a+smooth*b))
  }
  ctx.fillStyle=grad
  ctx.strokeStyle=grad
  if(scores.some(n=>n!==0))for(let j=-23;j<=23;j++){
    const v=j/23
    ctx.globalAlpha=.74-.37*Math.abs(v)
    for(let x=0;x<w;x+=w<600?1.5:3){
      const u=x/w
      const d=Math.exp(-((u-focus)**2)*130)
      const base=line(x)
      if(base===null)continue
      const y=base+h*v*(.1+.04*cos(u*22+t)+.043*sin(u*33-t+v*3)+d*.1)
      ctx.fillRect(x,y,1.4,1.45)
    }
  }
  ctx.globalAlpha=1
  ctx.lineWidth=2.5
  ctx.beginPath()
  let connected=false
  for(let x=0;x<=w;x+=2){
    const y=line(x)
    if(y===null){connected=false;continue}
    if(connected)ctx.lineTo(x,y)
    else ctx.moveTo(x,y)
    connected=true
  }
  ctx.stroke()
  ctx.globalAlpha=1
}
