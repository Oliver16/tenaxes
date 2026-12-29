import {AXES} from '../instrument'
import {clearest,title} from './clearest'
import {rc3CandidatePatterns} from './rc3-catalog'
import {evaluatePatterns,interpretRc3,rc3Bank,type OrdinaryResponses} from './rc3-profile'
import fixtures from './rc3-wave-examples.json'

// Short captions for the demo only. The full two-position definition stays available on tap.
const captions:Record<string,string>={
  continuity_gradualism:'Traditionalist',
  federal_constitutionalist:'Federalist',
  devolved_direct_democracy:'Localist',
  workplace_democracy:'Labor Advocate',
  intrinsic_habitat_conservation:'Conservationist',
  objective_value_pluralism:'Value Pluralist',
  democratic_technical_delegation:'Delegation Advocate',
  judicial_entrenchment:'Constitutionalist',
  private_ownership_free_expression:'Market Liberal',
}

// Fictional blind-panel responses. Only the scored summaries reach the client.
export function homeProfiles(){
  const families=new Map(rc3Bank.scopes.map(s=>[s.id,s.displayFamily]))
  const profiles=fixtures.map(row=>interpretRc3(row.answers as OrdinaryResponses))
  const axes=Object.values(AXES).flatMap(f=>profiles[0].commitments
    .filter(e=>families.get(e.scopes[0])===f.id)
    .map(e=>({id:e.id,name:title(e),family:f.name,pole_positive:e.positive,pole_negative:e.negative})))
  const examples=profiles.map(profile=>{
    const {commitments}=profile
    const shared=evaluatePatterns(profile,rc3CandidatePatterns,true).evaluations
      .filter(e=>e.qualified)
      .sort((a,b)=>a.pattern.name.localeCompare(b.pattern.name))
      .map(({pattern})=>({id:pattern.id,label:captions[pattern.id],summary:pattern.summary}))
    const byId=new Map(commitments.map(e=>[e.id,e]))
    const ordered=axes.map(a=>byId.get(a.id)!)
    return {
      shared,
      values:ordered.map(e=>e.score===null?null:e.score*100),
      backed:ordered.map(e=>e.status==='backed'),
      top:clearest(commitments).map(e=>ordered.indexOf(e)),
    }
  })
  return {axes,examples}
}
export type HomeProfiles=ReturnType<typeof homeProfiles>
