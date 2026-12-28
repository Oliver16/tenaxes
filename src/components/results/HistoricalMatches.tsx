import Link from 'next/link'
import {BANK_ITEMS} from '@/lib/question-bank'
import profiles from '@/lib/history/provisional.json'
import {historyTiers,drivers,peopleGroups, type opposition,type Match} from '@/lib/history/ranking'
import ComparisonDetail from './ComparisonDetail'

const prompts=new Map(BANK_ITEMS.map(q=>[q.id,q.text.split(' In other words')[0]]))

function Person({match:m,rank,split,compact}:{match:Match,rank:number,split?:NonNullable<ReturnType<typeof opposition>>,compact:boolean}){
  const far=!!split
  const axes=far?[]:drivers(m)
  const percent=split?100*split.score:m.similarity
  const row=<>
    <span className="rank-name"><span>0{rank}</span><strong>{m.name}</strong><b>{Math.round(percent)}<small>{far?'/100 opposition':'/100'}</small></b></span>
    <span className="rank-scale"><i style={{width:percent+'%'}}/></span>
    <span className="rank-caption">{split ? split.issues.slice(0,2).map(d=>d.name).join(' / ') : 'Closest on '+axes[0].name}</span>
    {split && <span className="rank-meta">Opposite sides on {split.opposed.length} of {split.total} questions</span>}
  </>
  if(compact)return <Link className="rank-row" href={'/results/sample/people#match-'+(far?'far':'near')+rank}>{row}</Link>
  return <details className="rank-row" id={'match-'+(far?'far':'near')+rank}>
    <summary>{row}<span className="rank-meta">{split ? split.issues.length+' areas of disagreement' : m.shared.length+' shared answers'} <b>{far?'Where we split':'Why?'} +</b></span></summary>
    <div className="rank-breakdown">
      <p>{m.context} &middot; {m.era} &middot; {m.sourceCount} sources</p>
      {split&&<><h4>Opposite answers by dimension</h4>
        {split.issues.map(d=><div key={d.name}><span>{d.name}</span><span className="rank-scale"><i style={{width:(100*d.n/d.total)+'%'}}/></span><b>{d.n}/{d.total}</b></div>)}
        <p>These are raw counts. The score above balances all {split.dimensions} qualifying dimensions, including those with no disagreements.</p></>}
      {!far && <><h4>Agreement by dimension</h4>
      {axes.map(d=><div key={d.axis}><span>{d.name} ({d.count})</span><span className="rank-scale"><i style={{width:d.score+'%'}}/></span><b>{Math.round(d.score)}</b></div>)}
      {m.dimensions>m.scoredDimensions&&<p>Dimensions with one shared answer are shown for context and excluded from the score.</p>}</>}
    </div>
    <ComparisonDetail opposing={far} name={m.name} pairs={(split?.opposed??m.shared).map(p=>({...p,prompt:prompts.get(p.id)??'Question '+p.id}))} sources={m.evidence}/>
  </details>
}

export function HistoricalMatches({responses,version,compact=false}:{responses:Record<number,number|null|undefined>,version:string|null,compact?:boolean}){
  const {strict}=historyTiers(responses,version,profiles,false,true)
  const {closest,opposing}=peopleGroups(strict)
  return <section className="people-ranking" id="parallels">
    {!compact&&<h2>People matches</h2>}
    <p><strong>Provisional estimates</strong> &middot; {strict.length} of {profiles.length} figures meet the overlap criteria. Positions are inferred from public records and have not been independently reviewed.</p>
    {!strict.length?<p>No figures meet the comparison criteria yet.</p>:<div className="rank-columns">
      <div>
        <h3>Closest matches</h3>
        <p>Whose answers most resemble yours?</p>
        {closest.map((m,j)=><Person key={m.name} match={m} rank={j+1} compact={compact}/>)}
      </div>
      <div>
        <h3>Opposing views</h3>
        <p>Who takes the other side across several issues?</p>
        {opposing.map(({match,split},j)=><Person key={match.name} match={match} split={split} rank={j+1} compact={compact}/>)}
        {!opposing.length&&<p>Too few direct disagreements across different issues to rank anyone.</p>}
      </div>
    </div>}
    <details className="rank-method"><summary>How are the two lists ranked?</summary>
      <p>Each shared answer starts at 100 and loses 25 points per step apart. We average within each dimension, then give each scored dimension equal weight. A figure needs 24 shared answers, eight dimensions, five sources and six dimensions with at least two answers each. Only those repeated dimensions count.</p>
      <p>Opposing views counts only questions where both sides took a position, with at least two such questions per dimension. Agree versus disagree counts as opposition. Differences in intensity and neutral answers never count as opposition. We require 12 comparable answers across four dimensions and at least three disagreements across two dimensions. Each dimension counts equally. We add one agreement and one disagreement per dimension before averaging the opposing shares, so small samples have less pull. Scores below 50 are omitted. Questions vary by person. The lists are independent.</p>
    </details>
  </section>
}
