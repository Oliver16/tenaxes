import catalog from '@/lib/d8/catalog.json'
import type { Answers } from '@/lib/d8/bank'
type Match = {
  kind?:string; grade?:string; policy?:string
  split?:{support:string[];oppose:string[]}
  applications?:Record<string,string[]>
}

// Keep the frozen score and the underlying evidence intact, including for previously saved results.
export function presentProfiles(answers:Answers,scores:Record<string,unknown>,edition?:string){
  return Object.fromEntries(Object.entries(scores).map(([id,raw])=>{
    const row=raw as Match
    if(row?.kind!=='profile'||!row.split||row.grade==='hidden')return [id,raw]
    // Several rules can describe the same belief. Count its family once, as the scorer does.
    const rules=(catalog.rules as Record<string,Record<string,{family?:string}>>)[id]??{}
    const families=(claims:string[])=>new Set(claims.map(key=>rules[key]?.family??key))
    const support=families(row.split.support), oppose=families(row.split.oppose)
    const classify=(grade:'hidden'|'scoped',policy:string)=>[id,{...row,grade,policy,display:'position',publishable:false,baseline:grade}]
    // Describe who decides ordinary laws without changing the stored rule evidence.
    if(row.grade==='full' && (id==='AUTH.DD'||id==='AUTH.RD')){
      const law=answers['G5.a/Common/1']
      const reason=law==='concurrent'
        ? 'You require both legislators and voters to approve a law. Neither can enact it alone.'
        : law==='some_binding'
          ? 'You give legislators the final say on most laws and voters a binding vote on some. This combines representative and direct democracy.'
          : id==='AUTH.RD' && !row.split.support.includes('RD.3')
            ? 'Electing representatives and letting winners take office leaves open who decides ordinary laws.'
            : ''
      if(reason)return [id,{...row,grade:'qualified',policy:reason}]
    }
    if(id==='CULT.06'&&(answers['BE-13/Common/1']==='irrelevant'||['irrelevant','none'].includes(String(answers['BE-13/Clarify/1'])))){
      return classify('hidden','You reject an ancestry requirement. Other views you hold about national belonging do not establish ethnic nationalism.')
    }
    // The scorer's narrow injury finding applies precisely when the general belief is opposed.
    const injuryCases = ['S4.a/Common/1','S4.a/Cases/2','S4.a/Clarify/1']
    const applied = row.policy ? row.applications?.[row.policy] : undefined
    if(edition==='cases-2' && id==='AUTH.PAT' && row.grade==='scoped' &&
      applied && injuryCases.every(slot=>applied.includes(slot))){
      return [id,raw]
    }
    if(oppose.size>support.size){
      return classify('hidden','You oppose more defining beliefs than you support. Agreement on individual points does not establish a match.')
    }
    if(id==='ECON.03' && row.grade==='shared' && support.size && !oppose.size){
      const core:Record<string,string>={
        '600':'a mixed economy with a private majority, public firms and cooperatives',
        '608':'markets within public rules','610':'narrowing economic gaps','611':'public guarantees for essential services',
        '613':'extensive regulation','617':'progressive taxation','620':'labor rights and broad bargaining agreements',
        '623':'democratic direction of reform through elected government',
        '626':'competitive elections and a peaceful transfer of power','628':'constitutional reform',
      }
      const open=Object.entries(core).filter(([key])=>!support.has('ECON.03.'+key)).map(([,label])=>label)
      const detail=open.length ? ' The answers do not yet establish '+open.join(', ')+'.' : ''
      const explanation='Agreement on individual beliefs does not by itself satisfy every condition for social democracy.'
      return [id,{...row,policy:[explanation+detail,row.policy].filter(Boolean).join(' ')}]
    }
    if(row.grade==='shared'&&!support.size){
      return classify('hidden',row.policy||'No defining belief was supported.')
    }
    if((row.grade==='full'||row.grade==='qualified')&&!support.size){
      return classify('scoped',row.policy||'Only a narrower position is established. No complete defining belief was confirmed.')
    }
    return [id,raw]
  }))
}
