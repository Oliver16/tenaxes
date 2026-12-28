'use client'

import {useEffect,useState} from 'react'
import type {CollisionPairViewModel as Pair} from '@/lib/results/collision-view'
import {signed} from '@/lib/results/wave'

const filters=[
  ['All',(_:Pair)=>true],
  ['Against a stated priority',(p:Pair)=>p.anyContradiction],
  ['Changed sides',(p:Pair)=>p.classification==='cross_pressured'],
  ['Same priority twice',(p:Pair)=>p.classification==='aligned'&&p.direction>0],
  ['Gave way twice',(p:Pair)=>p.classification==='aligned'&&p.direction<0],
  ['Unclear',(p:Pair)=>p.classification==='inconclusive']
] as const

export function ConflictsExplorer({pairs,axisOptions}:{pairs:Pair[],axisOptions:{id:string,name:string}[]}){
  const [filter,setFilter]=useState(0)
  const [axis,setAxis]=useState('')
  const [index,setIndex]=useState(0)
  const scoped=pairs.filter(p=>!axis||p.axisA===axis||p.axisB===axis)
  const list=scoped.filter(filters[filter][1])
  const pair=list[index]
  useEffect(()=>{
    function follow(){
      const n=pairs.findIndex(p=>'#pair-'+encodeURIComponent(p.pairId)===location.hash)
      if(n>=0){setAxis('');setFilter(0);setIndex(n)}
    }
    follow()
    window.addEventListener('hashchange',follow)
    return ()=>window.removeEventListener('hashchange',follow)
  },[pairs])
  function go(n:number){
    setIndex(n)
    const item=list[n]
    history.replaceState(history.state,'','#pair-'+encodeURIComponent(item.pairId))
  }
  function reset(){
    setIndex(0)
    history.replaceState(history.state,'',location.pathname+location.search)
  }
  return <section className="tradeoffs">
    <h2>What won out?</h2>
    <p>Each comparison tests one value in two situations. Start with the choices that went furthest against your stated priorities.</p>
    <div className="trade-filters">
      {filters.map(([title,test],i)=><button key={title} aria-pressed={filter===i} onClick={()=>{setFilter(i);reset()}}>{title} <b>{scoped.filter(test).length}</b></button>)}
      <select aria-label="Filter by dimension" value={axis} onChange={e=>{setAxis(e.target.value);setFilter(0);reset()}}>
        <option value="">All dimensions</option>
        {axisOptions.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </div>
    {!pair?<p>No comparisons here. Choose another filter.</p>:<div className="trade-focus">
      <div className="trade-nav">
        <button aria-label="Previous conflict" disabled={index===0} onClick={()=>go(index-1)}>&larr; Back</button>
        <select value={index} aria-label="Jump to a conflict" onChange={e=>go(Number(e.target.value))}>
          {list.map((p,i)=><option key={p.pairId} value={i}>{i+1} / {list.length} &middot; {p.sharedLabel} vs. {p.otherAxisName}</option>)}
        </select>
        <button aria-label="Next conflict" disabled={index===list.length-1} onClick={()=>go(index+1)}>Next &rarr;</button>
      </div>
      <div aria-live="polite" id={'pair-'+pair.pairId}>
        <h3>{pair.narrative}</h3>
        <div className="trade-grid">{pair.probes.map((q,i)=>{
          const clear=q.outcome==='protected'||q.outcome==='traded'
          const won=q.outcome==='protected'?pair.sharedLabel:q.opposingLabel
          const lost=q.outcome==='protected'?q.opposingLabel:pair.sharedLabel
          return <article key={q.pairKey}>
            <small>Decision {i+1} &nbsp; / &nbsp; {q.answerLabel}</small>
            {clear?<dl><div><dt>Won out</dt><dd>{won}</dd></div><div><dt>Gave way</dt><dd>{lost}</dd></div></dl>
              :<strong>{q.outcome==='neutral'?'You chose the middle position.':'No scored choice.'}</strong>}
            {q.contradictedLabel&&q.contradictedSupport!==null&&q.priorWinner!==null&&
              <p className="trade-gap">Your principles favored {lost.toLowerCase()} ({signed(q.contradictedSupport)}) over {won.toLowerCase()} ({signed(q.priorWinner)}). Your choice went the other way.</p>}
            {q.questionText&&<p>{q.questionText.split(' In other words')[0]}</p>}
            {q.questionText?.includes(' In other words')&&<details><summary>In other words</summary>{q.questionText.split(' In other words')[1].replace(/^,? /,'')}</details>}
          </article>
        })}</div>
      </div>
    </div>}
    <details><summary>Why this order?</summary><p>We show pairs with two clear decisions first. We compare your earlier support for each value on a scale from &minus;100 to +100. If the value that lost scored at least +20 and outranked the winner, we highlight the reversal. The widest gap comes first. Changing sides can also reflect a meaningful difference between situations.</p></details>
  </section>
}
