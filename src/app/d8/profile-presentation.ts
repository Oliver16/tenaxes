import type { Answers } from '@/lib/d8/bank'
type Match = {
  kind?:string; grade?:string; policy?:string
  split?:{support:string[];oppose:string[]}
}

// Keep the frozen score and the underlying evidence intact, including for previously saved results.
export function presentProfiles(answers:Answers,scores:Record<string,unknown>){
  return Object.fromEntries(Object.entries(scores).map(([id,raw])=>{
    const row=raw as Match
    if(row?.kind!=='profile'||!row.split||row.grade==='hidden')return [id,raw]
    const {support,oppose}=row.split
    const classify=(grade:'hidden'|'scoped',policy:string)=>[id,{...row,grade,policy,display:'position',publishable:false,baseline:grade}]
    if(id==='CULT.06'&&(answers['BE-13/Common/1']==='irrelevant'||['irrelevant','none'].includes(String(answers['BE-13/Clarify/1'])))){
      return classify('hidden','You reject an ancestry requirement. Other views you hold about national belonging do not establish ethnic nationalism.')
    }
    if(oppose.length>support.length){
      return classify('hidden','You oppose more defining beliefs than you support. Agreement on individual points does not establish a match.')
    }
    if(id==='ECON.03' && row.grade==='shared' && support.length && !oppose.length){
      const core:Record<string,string>={
        '600':'a mixed economy with a private majority, public firms and cooperatives',
        '608':'markets within public rules','610':'narrowing economic gaps','611':'public guarantees for essential services',
        '613':'extensive regulation','617':'progressive taxation','620':'labor rights and broad bargaining agreements',
        '623':'elected government acting through law','624':'democratic direction of reform',
        '626':'competitive elections and a peaceful transfer of power','628':'constitutional reform',
      }
      const open=Object.entries(core).filter(([key])=>!support.includes('ECON.03.'+key)).map(([,label])=>label)
      const detail=open.length ? ' Still unconfirmed in the defining evidence: '+open.join(', ')+'.' : ''
      const explanation='Agreement on individual beliefs does not by itself satisfy every condition for social democracy.'
      return [id,{...row,policy:[explanation+detail,row.policy].filter(Boolean).join(' ')}]
    }
    if(row.grade==='shared'&&!support.length){
      return classify('hidden',row.policy||'No defining belief was supported.')
    }
    if((row.grade==='full'||row.grade==='qualified')&&!support.length){
      return classify('scoped',row.policy||'Only a narrower position is established. No complete defining belief was confirmed.')
    }
    return [id,raw]
  }))
}
