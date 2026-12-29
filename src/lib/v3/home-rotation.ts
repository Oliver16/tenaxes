import type {HomeProfiles} from './home-profiles'
import {leanName} from './lean-labels'

type Example=HomeProfiles['examples'][number]

// Optimize only presentation order, never the answers, evidence or scores.
export function rotation({examples,axes}:HomeProfiles){
  const focus=examples[0].top[0]??0
  const names=(p:Example)=>p.shared.length?p.shared.slice(0,3).map(m=>m.label):
    p.top.length?[leanName(axes[p.top[0]].id,p.values[p.top[0]]!)]:[]
  const headlines=examples.map(names)
  const cost=examples.map((a,i)=>examples.map((b,j)=>{
    const distance=Math.sqrt(a.values.reduce<number>((sum,v,k)=>sum+((v??0)-(b.values[k]??0))**2,0)/a.values.length)
    const delta=Math.abs((a.values[focus]??0)-(b.values[focus]??0))
    const repeated=headlines[i].filter(name=>headlines[j].includes(name)).length
    return 8*Math.max(0,53-distance)**2+Math.max(0,30-delta)**2+repeated*1000+
      (headlines[i].join()===headlines[j].join()?10000:0)-distance
  }))
  const n=examples.length
  const edge=(a:number,b:number)=>cost[a][b]
  const quality=(order:number[])=>order.reduce((sum,i,k)=>sum+edge(i,order[(k+1)%n]),0)
  let best=examples.map((_,i)=>i)
  let seed=37
  for(let pass=0;pass<24;pass++){
    const order=examples.map((_,i)=>i)
    for(let i=n-1;i>1;i--){
      seed=seed*16807%2147483647
      const j=1+seed%i
      ;[order[i],order[j]]=[order[j],order[i]]
    }
    // Reversing a segment changes only its two boundary edges, including the loop seam.
    let changed=true
    while(changed){
      changed=false
      for(let i=1;i<n-1;i++)for(let j=i+1;j<n;j++){
        const a=order[i-1],b=order[i],c=order[j],d=order[(j+1)%n]
        if(edge(a,c)+edge(b,d)+1e-6<edge(a,b)+edge(c,d)){
          order.splice(i,j-i+1,...order.slice(i,j+1).reverse())
          changed=true
        }
      }
    }
    if(quality(order)<quality(best))best=order
  }
  return best.map(i=>examples[i])
}
