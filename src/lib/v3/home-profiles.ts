import {AXES} from '../instrument'
import {clearest,title} from './clearest'
import {rc3CandidatePatterns} from './rc3-catalog'
import {homeMatches} from './home-matches'
import {interpretRc3,rc3Bank,type OrdinaryResponses} from './rc3-profile'
import fixtures from './rc3-wave-examples.json'

// Fictional blind-panel responses. Only the scored summaries reach the client.
export function homeProfiles(){
  const families=new Map(rc3Bank.scopes.map(s=>[s.id,s.displayFamily]))
  const profiles=fixtures.map(row=>interpretRc3(row.answers as OrdinaryResponses))
  const axes=Object.values(AXES).flatMap(f=>profiles[0].commitments
    .filter(e=>families.get(e.scopes[0])===f.id)
    .map(e=>({id:e.id,name:title(e),family:f.name,pole_positive:e.positive,pole_negative:e.negative})))
  const required=new Set(rc3CandidatePatterns.flatMap(p=>p.terms.map(t=>t.id)))
  const sliderByTopic=new Map(axes.flatMap((axis,i)=>profiles[0].commitments
    .find(e=>e.id===axis.id)!.scopes.map(id=>[id,i] as const)))
  const examples=profiles.map(profile=>{
    const {commitments}=profile
    const topics=profile.scopes.filter(t=>required.has(t.id)).map(
      ({id,score,supportedDirection,descriptiveDirection,observed,total,status})=>({
        id,score,supportedDirection,descriptiveDirection,observed,total,status,
        slider:sliderByTopic.get(id)??-1,
      }))
    const shared=homeMatches(topics)
    const byId=new Map(commitments.map(e=>[e.id,e]))
    const ordered=axes.map(a=>byId.get(a.id)!)
    return {
      shared,topics,
      values:ordered.map(e=>e.score===null?null:e.score*100),
      backed:ordered.map(e=>e.status==='backed'),
      top:clearest(commitments).map(e=>ordered.indexOf(e)),
    }
  })
  return {axes,examples}
}
export type HomeProfiles=ReturnType<typeof homeProfiles>
