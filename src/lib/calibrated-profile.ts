import {hybridProfile, responseEvidence} from './hybrid-profile'
import {qualifiedScores, CLOSE_MARGIN, matchStrengthLabel} from './flavor-matcher'

type Result=ReturnType<typeof hybridProfile>
type Options=Parameters<typeof hybridProfile>
type Scores=Options[0]

// Rounded median and 95th percentile of the best of 120 fits under the
// synthetic null in scripts/profile-null.mjs. These anchors are specific
// to this taxonomy and matcher. They do not estimate membership probability.
export const anchors=[.725,.851] as const
export function calibratedScore(raw:number){
  const [median,high]=anchors
  if(raw<=median)return .50*raw/median
  if(raw<=high)return .50+.25*(raw-median)/(high-median)
  return .75+.25*(raw-high)/(1-high)
}

export function calibrate(result:Result){
  const best=calibratedScore(result.matches[0]?.affinity??0)
  const near=(v:number)=>best-calibratedScore(v)<=CLOSE_MARGIN+1e-12
  const close=result.matches.length>1&&near(result.matches[1].affinity)
  const matches=result.matches.map(m=>{
    const affinity=calibratedScore(m.affinity)
    return {...m,model:'polyaxis-120-v1',raw:m.affinity,affinity,close:close&&near(m.affinity),
      match_strength:affinity<.5?'Weak':matchStrengthLabel(affinity)}
  })
  return {...result,matches}
}

// Measure local sensitivity separately. A monotone scale cannot improve
// rank stability. Keep the original evidence fixed in every comparison.
export function comparisonAt(scores:Scores,coverage:Options[1],evidence:ReturnType<typeof responseEvidence>|undefined,percent:number){
  const scaled=Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,v*(percent/100)]))
  const q=qualifiedScores(scaled,coverage)
  const raw=hybridProfile(q,coverage,evidence)
  const adjusted=calibrate(raw)
  const top=adjusted.matches[0]
  const changes:Record<string,number>={}
  let trials=0,retained=0
  const step=Math.min(.05,.15*raw.amplitude)
  if(top){
    for(const id of Object.keys(q)){
      for(const sign of [-1,1]){
        const next=q[id]+sign*step
        if(Math.abs(next)>1)continue
        const leader=hybridProfile({...q,[id]:next},coverage,evidence).matches[0]
        trials++
        if(leader?.flavor_id===top.flavor_id)retained++
        else{
          const name=leader?.name??'No match'
          changes[name]=(changes[name]??0)+1
        }
      }
    }
  }
  const rivals=Object.entries(changes).sort((a,b)=>b[1]-a[1])
  return {percent,adjusted,step,trials,retained,rivals}
}

export function currentMatches(scores:Scores,coverage?:Options[1],evidence?:Options[2]){
  const {matches}=calibrate(hybridProfile(scores,coverage,evidence))
  return matches.slice(0,Math.max(5,matches.filter(m=>m.close).length))
    .map(({parts,scale,raw,...summary})=>summary)
}
