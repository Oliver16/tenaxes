// node --import tsx scripts/audit-voter-stories.mjs
import {AXES} from '../src/lib/instrument.ts'
import {hybridProfile} from '../src/lib/hybrid-profile.ts'
import {calibrate} from '../src/lib/calibrated-profile.ts'
import {mixed} from './archetype-personas.mjs'

// Fictional stories with candidate readings chosen before running the matcher.
// Values follow C1-C11 then F1-F7, on the same -4..4 scale as the original cases.
const stories=[
 ['Pat','Town planner who wants modest local zoning reform, neighborhood input and gradual change','Moderate Localist|Civic Decentralist',[0,0,1,2,0,0,0,1,1,0,1,-2,0,0,1,0,1,0]],
 ['Gia','Catholic union nurse who favors redistribution, family traditions and diplomacy','Traditional Labor Advocate|Labor Traditionalist|Christian Democratic Tradition',[-1,-3,0,1,-3,1,0,0,0,-2,1,-1,0,1,0,0,1,-2]],
 ['Kit','Small retailer who wants lower taxes, marriage equality and privacy protections','Socially Liberal Fiscal Conservative|Classical Liberal',[3,3,3,1,2,1,0,1,0,0,2,-1,1,0,2,0,1,0]],
 ['Bo','Reservist who backs deterrence but wants warrants, judicial oversight and privacy','Security Constitutionalist|Civil Liberties Defense Advocate|Defense Moderate',[0,0,3,0,0,0,-1,1,0,0,1,-1,1,0,3,0,1,3]],
 ['Ren','Wildlife biologist who favors cautious development, independent science and gradual habitat protection','Science-Based Conservationist|Precautionary Technocrat|Moderate Environmentalist',[0,0,0,1,0,1,1,-2,3,0,1,-2,-1,0,0,3,1,0]],
 ['Hal','Machinist who backs tariffs, public investment, union contracts and national independence','Economic Nationalist|Industrial Modernizer',[-3,-2,0,0,-1,-2,-3,2,0,0,0,0,1,0,0,-1,1,0]],
 ['Liv','Cautiously internationalist voter who favors treaties, incremental change and representative institutions','Moderate Internationalist|Multilateral Reformer',[0,0,1,0,1,1,2,0,0,0,1,-2,-1,0,1,0,2,0]],
 ['Ash','Single issue privacy voter with no other commitments','none',[0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]]
]
for(const [name,,expected,views] of [...stories,...mixed]){
  const runs=[100,70,50,30,10].map(level=>{
    const scores=Object.fromEntries(Object.keys(AXES).map((id,i)=>[id,views[i]*level/400]))
    return calibrate(hybridProfile(scores)).matches
  })
  const top=runs[0].slice(0,3)
  const hit=!expected?'explore':expected==='none'?(top.length?'miss':'pass'):
    top.findIndex(m=>expected.split('|').includes(m.name))+1||'miss'
  console.log(name,hit,runs.map(([m])=>m?m.name+' '+Math.round(m.affinity*100)+(m.close?'*':''):'—').join(' / '),
    ' runners:',top.slice(1).map(m=>m.name).join(', '))
}
