import {AXES} from '../instrument'
import {clearest,title} from './clearest'
import {interpretRc3,rc3Bank,type OrdinaryResponses} from './rc3-profile'
import fixtures from './rc3-wave-examples.json'

// Fictional blind-panel responses. Only the scored summaries reach the client.
export function homeProfiles(){
  const families=new Map(rc3Bank.scopes.map(s=>[s.id,s.displayFamily]))
  const profiles=fixtures.map(row=>interpretRc3(row.answers as OrdinaryResponses))
  const axes=Object.values(AXES).flatMap(f=>profiles[0].commitments
    .filter(e=>families.get(e.scopes[0])===f.id)
    .map(e=>({id:e.id,name:title(e),family:f.name,pole_positive:e.positive,pole_negative:e.negative})))
  const examples=profiles.map(({commitments})=>{
    const byId=new Map(commitments.map(e=>[e.id,e]))
    const ordered=axes.map(a=>byId.get(a.id)!)
    return {
      values:ordered.map(e=>e.score===null?null:e.score*100),
      backed:ordered.map(e=>e.status==='backed'),
      top:clearest(commitments).map(e=>ordered.indexOf(e)),
    }
  })
  return {axes,examples}
}
export type HomeProfiles=ReturnType<typeof homeProfiles>
