import Link from 'next/link'
import {BANK_ITEMS} from '@/lib/question-bank'
import profiles from '@/lib/history/provisional.json'
import {historyTiers,drivers,extremes,type Match} from '@/lib/history/ranking'
import ComparisonDetail from './ComparisonDetail'

const prompts=new Map(BANK_ITEMS.map(q=>[q.id,q.text.split(' In other words')[0]]))

function Person({match:m,rank,far,compact}:{match:Match,rank:number,far:boolean,compact:boolean}){
  const axes=drivers(m)
  const best=axes[0],worst=axes.at(-1)!
  const primary=far?worst:best
  const row=<>
    <span className="rank-name"><span>0{rank}</span><strong>{m.name}</strong><b>{Math.round(m.similarity)}<small>/100</small></b></span>
    <span className="rank-scale"><i style={{width:m.similarity+'%'}}/></span>
    <span className="rank-caption">{far?'Largest gap':'Closest on'} &middot; {primary.name} &middot; {Math.round(primary.score)}/100</span>
  </>
  if(compact)return <Link className="rank-row" href={'/results/sample/people#match-'+(far?'far':'near')+rank}>{row}</Link>
  return <details className="rank-row" id={'match-'+(far?'far':'near')+rank}>
    <summary>{row}<span className="rank-meta">{m.shared.length} shared answers &middot; {m.scoredDimensions} scored dimensions <b>Why? +</b></span></summary>
    <div className="rank-breakdown">
      <p>{m.context} &middot; {m.era} &middot; {m.sourceCount} sources</p>
      <h4>Agreement by dimension</h4>
      {axes.map(d=><div key={d.axis}><span>{d.name} ({d.count})</span><span className="rank-scale"><i style={{width:d.score+'%'}}/></span><b>{Math.round(d.score)}</b></div>)}
      {m.dimensions>m.scoredDimensions&&<p>Dimensions with one shared answer are shown for context and excluded from the score.</p>}
    </div>
    <ComparisonDetail name={m.name} pairs={m.shared.map(p=>({...p,prompt:prompts.get(p.id)??'Question '+p.id}))} sources={m.evidence}/>
  </details>
}

export function HistoricalMatches({responses,version,compact=false}:{responses:Record<number,number|null|undefined>,version:string|null,compact?:boolean}){
  const {strict}=historyTiers(responses,version,profiles,false,true)
  const groups=extremes(strict)
  return <section className="people-ranking" id="parallels">
    {!compact&&<h2>People matches</h2>}
    <p><strong>Provisional estimates</strong> &middot; {strict.length} of {profiles.length} figures meet the overlap criteria. Positions are inferred from public records and have not been independently reviewed.</p>
    {groups.length===0?<p>No distinct rankings are available for this profile.</p>:<div className="rank-columns">
      {groups.map((group,i)=><div key={i}>
        <h3>{i?'Farthest':'Closest'} matches</h3>
        {group.map((m,j)=><Person key={m.name} match={m} rank={j+1} far={i===1} compact={compact}/>)}
      </div>)}
    </div>}
    <details className="rank-method"><summary>How is overlap scored?</summary>
      <p>Each shared answer starts at 100 and loses 25 points per step apart. We average within each dimension, then give each scored dimension equal weight. A figure needs 24 shared answers, eight dimensions, five sources and six dimensions with at least two answers each. Only those repeated dimensions count.</p>
      <p>The questions can differ between figures. Farthest means the lowest overlap in this group. A high score implies neither endorsement nor agreement on unmeasured issues.</p>
    </details>
  </section>
}
