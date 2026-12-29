const colors=['#008b91','#007aea','#5d30fc','#9930ec','#ec3985']
export const amplitude=.35

// A cached strip of dots for each horizontal position replaces thousands of
// separate gradient fills per frame. Scale each strip about the measured curve.
export function createSignal(ctx:CanvasRenderingContext2D,w:number,h:number){
  const gradient=ctx.createLinearGradient(0,0,w,0)
  colors.forEach((color,i)=>gradient.addColorStop(i/4,color))
  const spacing=w<600?1.8:3
  const count=Math.ceil(w/spacing)
  const atlas=document.createElement('canvas')
  atlas.width=count*3
  atlas.height=141
  const brush=atlas.getContext('2d')!
  const tint=brush.createLinearGradient(0,0,atlas.width,0)
  colors.forEach((color,i)=>tint.addColorStop(i/4,color))
  brush.fillStyle=tint
  for(let row=0;row<47;row++){
    brush.globalAlpha=.78-.36*Math.abs(row-23)/23
    brush.fillRect(0,3*row,atlas.width,2)
  }
  // Rasterize the moving glow once. A new gradient and path on the first
  // transition can stall GPU shader compilation on software-backed browsers.
  const marker=document.createElement('canvas')
  marker.width=marker.height=88
  const pen=marker.getContext('2d',{willReadFrequently:true})!
  const glow=pen.createRadialGradient(44,44,0,44,44,44)
  glow.addColorStop(0,'#ffffff')
  glow.addColorStop(.4,'#ffffff99')
  glow.addColorStop(1,'#ffffff00')
  pen.fillStyle=glow
  pen.fillRect(0,0,88,88)
  pen.beginPath()
  pen.arc(44,44,10,0,Math.PI*2)
  pen.fillStyle='white'
  pen.fill()
  pen.strokeStyle='#6041cc'
  pen.lineWidth=4
  pen.stroke()
  return (t:number,focus:number,scores:number[],sweep:number|null)=>{
    if(!w||!h)return
    ctx.clearRect(0,0,w,h)
    const gap=w/scores.length
    const line=(x:number)=>{
      const idx=Math.max(0,Math.min(scores.length-1,x/gap-.5)),i=Math.floor(idx)
      const s=idx-i,smooth=s*s*(3-2*s)
      return h*(.5-amplitude*(scores[i]+smooth*((scores[i+1]??scores[i])-scores[i])))
    }
    if(scores.some(n=>n!==0)){
      for(let j=0;j<count;j++){
        const x=j*spacing,u=x/w,base=line(x)
        const accent=Math.exp(-((u-focus)**2)*130)
        const span=h*(.099+.033*Math.cos(u*22+t)+.028*Math.sin(u*33-t)+accent*.042)
        const radius=Math.min(span,base-6,h-base-6)
        if(radius>0)ctx.drawImage(atlas,3*j,0,2,atlas.height,x,base-radius,spacing*.52,radius*2)
      }
    }
    ctx.strokeStyle=gradient
    ctx.lineWidth=2.5
    ctx.beginPath()
    for(let x=0;x<=w;x+=2)ctx.lineTo(x,line(x))
    ctx.stroke()
    if(sweep!==null&&sweep>0){
      const x=w*sweep,y=line(x)
      ctx.save()
      ctx.globalAlpha=Math.min(1,sweep*10,(1-sweep)*10)
      ctx.drawImage(marker,0,0,88,88,x-22,y-22,44,44)
      ctx.restore()
    }
  }
}
