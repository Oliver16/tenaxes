const {sin,cos}=Math

export function signal(ctx:CanvasRenderingContext2D,w:number,h:number,t:number,focus:number,scores:number[]){
  const gap=w/scores.length
  const grad=ctx.createLinearGradient(0,0,w,0)
  const colors=['#008b91','#007aea','#5d30fc','#9930ec','#ec3985']
  colors.forEach((c,i)=>grad.addColorStop(i/4,c))
  const line=(x:number)=>{
    const idx=Math.max(0,Math.min(scores.length-1,x/gap-.5)),i=Math.floor(idx)
    const s=idx-i, smooth=s*s*(3-2*s)
    const a=scores[i],b=scores[Math.min(i+1,scores.length-1)]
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
      const y=base+h*v*(.1+.04*cos(u*22+t)+.043*sin(u*33-t+v*3)+d*.1)
      ctx.fillRect(x,y,1.4,1.45)
    }
  }
  ctx.globalAlpha=1
  ctx.lineWidth=2.5
  ctx.beginPath()
  for(let x=0;x<=w;x+=2)ctx.lineTo(x,line(x))
  ctx.stroke()
  ctx.globalAlpha=1
}
