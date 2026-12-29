'use client'

import {useId,useMemo,useRef,useState} from 'react'
import Link from 'next/link'
import Rc3Answers from './Rc3Answers'
import {AXES} from '@/lib/instrument'
import {smoothWavePath} from '@/lib/results/smooth-wave'
import {rc3CandidatePatterns} from '@/lib/v3/rc3-catalog'
import {RC3_BELIEF_COPY} from '@/lib/v3/rc3-belief-copy'
import {Rc3Priorities,Rc3PeopleMatches} from './Rc3Supplemental'
import {RC3_GATE,interpretRc3,rc3Bank,rc3PriorityReport,rc3DimensionSummary,rc3Alignment,type Rc3Profile,type Evidence,type OrdinaryResponses,type PriorityAnswer,type Rc3Pattern,evaluatePatterns} from '@/lib/v3/rc3-profile'

const families=Object.values(AXES)
const scopeFamily=new Map(rc3Bank.scopes.map(s=>[s.id,s.displayFamily]))
const statusText:Record<Evidence['status'],string>={backed:'Corroborated',weak:'Limited corroboration',mixed:'Mixed evidence',insufficient:'Limited evidence',descriptive:'Descriptive only'}
const strength=(e:Evidence)=>Math.abs(e.score??0)
const scoreTone=(score:number|null)=>score===null||Math.abs(score)<.15?'text-slate-700':score<0?'text-violet-800':'text-teal-800'
const poleTone=(score:number|null,direction:-1|1)=>score!==null&&score*direction>=.15?'font-bold '+scoreTone(score):'font-normal text-slate-500'
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+Math.round(n*100)
const shortNames:Record<string,string>={
 'commitment-01':'Public vs. private control','commitment-03':'Economic redistribution','commitment-04':'Worker influence','commitment-08':'Limits on state power','commitment-09':'Local vs. central authority','commitment-10':'Cultural traditions','commitment-12':'Family and marriage law','commitment-13':'Priority for citizens and members','commitment-14':'Immigration and residency','commitment-17':'Shared international authority','commitment-19':'Precaution and safeguards','commitment-20':'Environmental protection','commitment-21':'Moral standing of nature','commitment-23':'Moral pluralism','commitment-25':'Structural change vs. compromise','commitment-27':'Independent verification','commitment-28':'Punishment vs. repair','commitment-29':'Judicial limits','commitment-30':'Constitutional safeguards','commitment-31':'Who sets public goals','commitment-32':'Technical decision-making','commitment-33':'Direct vs. representative democracy','commitment-34':'Legitimacy of opposition','commitment-36':'Collective defense','commitment-37':'Military intervention',
 'econ.worker_voice':'Worker say in company decisions','econ.bargaining':'Collective bargaining rights','econ.exit':'Business failure','econ.licensing':'Occupational licensing','econ.property':'Property rights','econ.reparations':'Reparations','econ.employee_shares':'Employee share ownership','rights.medical_paternalism':'Medical autonomy','rights.public_health':'Public-health mandates','rights.drug_paternalism':'Drug possession laws','rights.firearms':'Firearm ownership','territory.indigenous':'Indigenous self-government','culture.parent_notice':'School accommodation and parent notice','culture.adult_gender_id':'Adult gender identification','culture.plural_marriage':'Plural marriage','community.partial_duties':'Duties to family and community','community.moral_need':'Equal moral weight of needs','tech.override':'Human override of automation','nature.animal':'Animal welfare','ethics.universalism':'Universal moral standards','reform.tactics':'Disruptive reform tactics','justice.peace_accountability':'Peace vs. accountability','justice.capital':'Capital punishment','expert.evidence_constraint':'Evidence and public choice','democracy.recall':'Midterm recall','force.arms_conditions':'Conditions on arms sales','force.nuclear_use':'First nuclear use'
}
const title=(e:Evidence)=>shortNames[e.id]??(e.name===e.id?e.positive+' / '+e.negative:e.name)
const capitalize=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1)
const pole=(e:Evidence)=>e.score===null||e.score===0?'Balanced':e.score>0?e.positive:e.negative
const belief=(e:Evidence)=>e.score===null||e.score===0?null:RC3_BELIEF_COPY[e.id]?.[e.score>0?1:0]??null
const position=(e:Evidence)=>{
  if(e.score===null)return 'No numeric answers'
  if(e.score===0)return 'Balanced on average'
  const phrase=belief(e)
  if(strength(e)<.15)return phrase?'Nearly balanced, with a small tilt: you '+phrase+'.':'Near balanced · '+capitalize(pole(e))
  if(phrase)return 'You '+phrase+'. ('+(strength(e)>=.65?'Strong':strength(e)>=.35?'Moderate':'Mild')+' preference)'
  return (strength(e)>=.65?'Strong preference · ':strength(e)>=.35?'Preference · ':'Mild preference · ')+capitalize(pole(e))
}
const familyOf=(e:Evidence)=>scopeFamily.get(e.scopes[0])
const inFamily=(e:Evidence,family:string)=>e.scopes.some(s=>scopeFamily.get(s)===family)
const hasSplit=(e:Evidence)=>e.contraryScopes.length>0||e.exceptions.length>0
const answerLabel=(a:OrdinaryResponses[number])=>a===null?'Not sure':a==='skip'?'Skipped':a===undefined?'Not answered':({[-2]:'Strongly disagree',[-1]:'Disagree',0:'Neutral / balanced',1:'Agree',2:'Strongly agree'} as Record<number,string>)[a]

function ResponseBreakdown({label,total,answered,unsure,skipped}:{label:string;total:number;answered:number;unsure:number;skipped:number}){
  const segments=[
    {label:'Answered',count:answered,color:'#087e79'},
    {label:'Not sure',count:unsure,color:'#a78bdb'},
    {label:'Skipped',count:skipped,color:'#d5a04b'},
    {label:'Unanswered',count:Math.max(0,total-answered-unsure-skipped),color:'#d8dce4'},
  ]
  const percent=(n:number)=>total?Math.round(n/total*100):0
  return <div className="min-w-0">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold text-slate-800">{label}</h3><span className="text-sm text-slate-600"><strong className="text-slate-900 tabular-nums">{answered}/{total}</strong> answered ({percent(answered)}%)</span></div>
    <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={segments.map(x=>x.label+': '+x.count).join(', ')}>
      {segments.map(x=>x.count>0&&<span key={x.label} style={{width:total?x.count/total*100+'%':'0%',backgroundColor:x.color}}/>)}
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4">
      {segments.map(x=><div key={x.label}><dt className="flex items-center gap-1.5 text-xs text-slate-600"><span className="w-2.5 h-2.5 shrink-0 rounded-sm" style={{backgroundColor:x.color}}/>{x.label}</dt><dd className="mt-1 font-mono text-xl font-semibold text-slate-900">{x.count} <span className="text-xs font-normal text-slate-500">({percent(x.count)}%)</span></dd></div>)}
    </dl>
  </div>
}
function AlignmentSummary({alignment,onInspect}:{alignment:ReturnType<typeof rc3Alignment>;onInspect?:()=>void}){
  const tone=alignment.rating===null?'text-slate-700':alignment.rating>=82?'text-teal-800':'text-amber-800'
  return <div className="border-t border-[#ded9e8] pt-4 mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
    <div className="shrink-0"><p className="text-xs font-medium text-slate-600">Principles / practice alignment</p><div className={'mt-1 text-4xl font-mono font-bold '+tone}>{alignment.rating===null?'—':alignment.rating}{alignment.rating!==null&&<span className="text-lg font-medium text-slate-500"> / 100</span>}</div></div>
    <div className="flex-1 min-w-[180px]"><strong className={'block text-lg '+tone}>{alignment.label}</strong><p className="mt-1 text-sm text-slate-600">{alignment.count} commitments included in the score across {alignment.dimensions} dimensions{alignment.largest!==null&&' · Largest gap '+Math.round(alignment.largest*100)+' points'}</p><p className="mt-1 text-xs text-slate-500">Measures differences between stated principles and applied responses, not sincerity or hypocrisy.</p></div>
    {onInspect&&<button type="button" className="text-sm font-semibold text-violet-700 hover:underline" onClick={onInspect}>Inspect alignment →</button>}
  </div>
}
function Marker({score,compact=false}:{score:number|null;compact?:boolean}){
  const left=score===null?50:50+50*score
  return <div className={'relative mx-2 rounded-full shadow-inner '+(compact?'h-2.5':'h-4 sm:h-5')} aria-label={score===null?'No numeric answers':'Position '+signed(score)} style={{background:score===null?'#e9e5ee':'linear-gradient(90deg,#aa8de8 0%,#e5dcf8 44%,#eeebf1 50%,#dbefea 56%,#52b4a5 100%)'}}>
    <span className="absolute inset-y-0 left-1/2 w-0.5 bg-slate-600/60 -translate-x-1/2"/>
    {score!==null&&<>
      <span className="absolute inset-y-0 rounded-full opacity-70" style={{left:Math.min(50,left)+'%',width:Math.abs(left-50)+'%',background:score<0?'#7250cb':score>0?'#14877b':'transparent'}}/>
      <span className={'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#231b3b] border-[2px] border-white ring-1 ring-[#30274a] shadow-md grid place-items-center '+(compact?'w-4 h-4':'w-6 h-6')} style={{left:left+'%'}}><span className={'rounded-full bg-white '+(compact?'w-1.5 h-1.5':'w-2 h-2')}/></span>
    </>}
  </div>
}
function DimensionSummary({positions,answers,profile,onSelect}:{positions:Evidence[];answers:OrdinaryResponses;profile:Rc3Profile;onSelect:(id:string)=>void}){
  return <section className="rounded-xl bg-white shadow-sm p-5 sm:p-7">
    <h2 className="text-3xl">Your 18 dimensions</h2><p className="mt-2 text-sm text-slate-600">Each score summarizes answers relevant to the two named poles. Mixed factors are flagged, and distinct positions are kept separate. Open a dimension to see all of its evidence.</p>
    <div className="mt-6 grid md:grid-cols-2 md:gap-x-9">
      {families.map(f=>{
        const group=positions.filter(e=>inFamily(e,f.id)),summary=rc3DimensionSummary(f.id,answers,profile)
        return <button type="button" key={f.id} onClick={()=>onSelect(f.id)} className="min-w-0 border-t border-[#e4dfea] py-4 text-left hover:bg-violet-50/50 group">
          <div className="flex items-start gap-3"><span className="mt-0.5 text-xs font-mono font-semibold text-violet-700 w-8 shrink-0">{f.id}</span><div className="min-w-0 flex-1"><h3 className="font-semibold text-slate-900">{f.name}</h3><p className="text-xs text-slate-500 mt-1">{summary.observed}/{summary.total} summary answers · {group.length} factors</p></div><strong className={"font-mono text-2xl sm:text-3xl font-bold tabular-nums "+scoreTone(summary.score)}>{signed(summary.score)}</strong><span className="text-violet-700 text-lg group-hover:translate-x-0.5 transition-transform" aria-hidden="true">›</span></div>
          <div className="ml-11 mt-3"><p className={"mb-3 text-base font-bold "+scoreTone(summary.score)}>{summary.score===null?'No numeric answers':Math.abs(summary.score)<.15?'Near the midpoint':summary.score>0?f.pole_positive:f.pole_negative}</p><Marker score={summary.score}/><div className="mt-3 flex justify-between gap-3 text-sm"><span className={poleTone(summary.score,-1)}>{f.pole_negative}</span><span className={"text-right "+poleTone(summary.score,1)}>{f.pole_positive}</span></div><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">{summary.mixed&&<span className="text-amber-800">Mixed factor directions</span>}{summary.separate>0&&<span className="text-slate-500">{summary.separate} distinct {summary.separate===1?'topic':'topics'} in detail</span>}</div></div>
        </button>
      })}
    </div>
  </section>
}
function Signature({commitments,onSelect}:{commitments:Evidence[];onSelect:(id:string)=>void}){
  const id=useId().replace(/:/g,'')
  const width=960,height=310,baseline=155,amplitude=140,step=width/families.length
  const dots=families.flatMap((f,i)=>{
    const group=commitments.filter(e=>familyOf(e)===f.id)
    return group.map((e,j)=>({e,x:i*step+step*(j+1)/(group.length+1),y:e.score===null?null:baseline-e.score*amplitude,family:f.id}))
  })
  const [selected,setSelected]=useState(()=>commitments.find(e=>familyOf(e)==='C3'&&e.score!==null)?.id??commitments[0]?.id??'')
  const active=dots.find(d=>d.e.id===selected)??dots[0]
  if(!active)return null
  const path=smoothWavePath(dots)
  // Fill to the neutral register without joining across missing observations.
  const runs:typeof dots[]=[]
  let current:typeof dots=[]
  for(const dot of dots){if(dot.y===null){if(current.length)runs.push(current);current=[]}else current.push(dot)}
  if(current.length)runs.push(current)
  const fill=runs.map(run=>smoothWavePath(run)+' L'+run.at(-1)!.x+' '+baseline+' L'+run[0].x+' '+baseline+' Z').join(' ')
  return <div className="signature w-full min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-3xl leading-tight text-slate-900">Your signature</h2>
      <span className="font-mono text-xs tracking-wider uppercase text-slate-500">{commitments.length} commitments · {families.length} dimensions</span>
    </div>
    <div className="mt-5 overflow-x-auto pb-2" tabIndex={0} aria-label="Scrollable profile signature">
      <div className="min-w-[690px]">
        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Political signature with separate measured commitment positions">
            <defs>
              <linearGradient id={id}><stop stopColor="#008481"/><stop offset=".48" stopColor="#4558d9"/><stop offset="1" stopColor="#9432c9"/></linearGradient>
              <pattern id={id+'stems'} width="5" height={height} patternUnits="userSpaceOnUse"><rect width="2.8" height={height} fill="white"/></pattern>
              <mask id={id+'bars'}><rect width={width} height={height} fill={`url(#${id}stems)`}/></mask>
            </defs>
            {[15,85,155,225,295].map(y=><path key={y} d={`M0 ${y}H${width}`} stroke={y===baseline?'#8e85a5':'#d5cee4'} strokeDasharray={y===baseline?'':'3 6'}/>)}
            <rect x={families.findIndex(f=>f.id===active.family)*step} width={step} y="4" height={height-8} rx="8" fill="#573be4" opacity=".055"/>
            <path d={fill} fill={`url(#${id})`} mask={`url(#${id}bars)`} opacity=".66"/>
            <path d={path} fill="none" stroke={`url(#${id})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{filter:'drop-shadow(0 2px 3px #7764c52a)'}}/>
            {dots.map(d=>d.y===null?null:<circle key={d.e.id} cx={d.x} cy={d.y} r="4.2" stroke={d.e.status==='backed'?'#403071':'#756b93'} fill={d.e.status==='backed'?'#403071':'white'} strokeWidth="1.5"/>)}
            <path d={`M${active.x} 8V302`} stroke="#6245ba" strokeWidth="1.5" opacity=".65" strokeDasharray="4 5"/>
            {active.y!==null&&<g><circle cx={active.x} cy={active.y} r="12" fill="white" stroke="#4e22ab" strokeWidth="2"/><circle cx={active.x} cy={active.y} r="6.4" fill={active.e.status==='backed'?'#4e22ab':'white'} stroke="#4e22ab" strokeWidth="1.6"/></g>}
          </svg>
          <div className="absolute inset-0">
            {dots.map((d,i)=>{
              const left=i===0?0:(dots[i-1].x+d.x)/2
              const right=i===dots.length-1?width:(d.x+dots[i+1].x)/2
              return <button key={d.e.id} type="button" aria-label={title(d.e)+' '+signed(d.e.score)} aria-pressed={d.e.id===active.e.id} onMouseEnter={()=>setSelected(d.e.id)} onFocus={()=>setSelected(d.e.id)} onClick={()=>setSelected(d.e.id)} className="absolute inset-y-0 rounded-sm focus-visible:outline-violet-600" style={{left:left/width*100+'%',width:(right-left)/width*100+'%'}}/>
            })}
          </div>
        </div>
        <div className="flex">{families.map(f=><span key={f.id} className={'flex-1 text-center font-mono text-[11px] '+(active.family===f.id?'font-bold text-violet-700':'text-slate-500')}>{f.id}</span>)}</div>
      </div>
    </div>
    <div className="mt-4 border-t border-[#e1daed] pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-mono text-violet-700">{active.family} · {families.find(f=>f.id===active.family)?.name}</div>
          <h3 className="text-lg sm:text-xl font-semibold mt-1">{title(active.e)}</h3>
        </div>
        <div className="text-right"><strong className={"font-mono text-3xl "+(active.e.score!==null&&active.e.score<0?'text-violet-800':'text-teal-800')}>{signed(active.e.score)}</strong><div className="text-xs text-slate-500">{statusText[active.e.status]}</div></div>
      </div>
      <p className="mt-2 text-sm text-slate-700 min-h-[2.5rem] sm:min-h-[1.25rem]">{position(active.e)}</p>
      <div className="mt-4">
        <Marker score={active.e.score}/>
        <div className="mt-3 flex justify-between gap-4 text-sm text-slate-600"><span>{capitalize(active.e.negative)}</span><span className="text-right">{capitalize(active.e.positive)}</span></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <select aria-label="Inspect a commitment" value={active.e.id} onChange={e=>setSelected(e.target.value)} className="rounded-lg border border-slate-200 p-2.5 max-w-full text-sm">{dots.map(d=><option key={d.e.id} value={d.e.id}>{d.family+' · '+title(d.e)}</option>)}</select>
        <button type="button" onClick={()=>onSelect(active.family)} className="font-semibold text-sm text-violet-700 hover:underline">Explore this dimension →</button>
      </div>
      <p className="mt-3 text-xs text-slate-500">Hover or tap a point to inspect it. Filled points show corroborated commitments; hollow points show descriptive readings. The curve connects observations, not an overall ideological scale.</p>
    </div>
  </div>
}
function RegisterSignature({commitments,onInspect}:{commitments:Evidence[];onInspect:(e:Evidence)=>void}){
  const comparable=commitments.filter(e=>e.gap!==null)
  const largeGaps=comparable.filter(e=>Math.abs(e.gap!)>=.30).sort((a,b)=>Math.abs(b.gap!)-Math.abs(a.gap!))
  const chartRef=useRef<HTMLDivElement>(null)
  const [selected,setSelected]=useState(()=>[...comparable].sort((a,b)=>Math.abs(b.gap!)-Math.abs(a.gap!))[0]?.id??'')
  const active=comparable.find(e=>e.id===selected)??comparable[0]
  if(!active)return <p className="mt-5 text-sm text-slate-600">No comparable principle-and-application readings.</p>
  const w=1120,h=292,left=40,right=1115,top=12,bottom=252,step=(right-left)/commitments.length
  const vx=(i:number)=>left+(i+.5)*step
  const vy=(n:number)=>top+(1-n)*(bottom-top)/2
  const selectedIndex=commitments.findIndex(e=>e.id===active.id)
  const groups=families.map(f=>({id:f.id,indices:commitments.map((e,i)=>familyOf(e)===f.id?i:-1).filter(i=>i>=0)})).filter(g=>g.indices.length)
  const inspect=(id:string)=>{
    setSelected(id)
    const chart=chartRef.current,index=commitments.findIndex(e=>e.id===id)
    if(chart&&index>=0)chart.scrollTo({left:vx(index)/w*chart.scrollWidth-chart.clientWidth/2,behavior:'smooth'})
  }
  return <div className="mt-6">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <div className="flex flex-wrap gap-5 font-mono text-xs">
        <span className="flex items-center gap-2 text-[#007e79]"><span className="h-2 w-2 rounded-full bg-[#007e79]"/>Principles</span>
        <span className="flex items-center gap-2 text-[#6240bf]"><span className="h-2 w-2 rotate-45 bg-[#6240bf]"/>Applied choices</span>
      </div>
      <span className="flex flex-wrap items-center gap-3 text-xs"><span className="flex items-center gap-1.5 text-[#96530b]"><span className="h-3 w-2 rounded-sm bg-[#dc9c3a]"/>Gap of 30+ points ({largeGaps.length})</span><span className="text-slate-500">{comparable.length} of {commitments.length} plotted</span></span>
    </div>
    <div ref={chartRef} className="mt-5 overflow-x-auto pb-2" tabIndex={0} aria-label="Scrollable principles and practice chart">
      <div className="relative min-w-[1000px]">
        <svg viewBox={'0 0 '+w+' '+h} className="w-full block" role="img" aria-label="Separate paired markers for principles and applied choices. Vertical lines show the difference.">
          {commitments.map((e,i)=>e.gap!==null&&Math.abs(e.gap)>=.30?<rect key={e.id} x={left+i*step+1} width={step-2} y="0" height={bottom+12} fill="#fbead0"/>:null)}
          <rect x={left+selectedIndex*step+1} width={step-2} y="0" height={bottom+12} fill="#b7a5f0" fillOpacity=".24" stroke="#8a6dd3" strokeWidth="1.3"/>
          {[1,.5,0,-.5,-1].map(n=><g key={n}><text x={left-9} y={vy(n)+3.5} textAnchor="end" fill="#5e5a68" fontSize="10" fontFamily="monospace">{signed(n)}</text><path d={'M'+left+' '+vy(n)+'H'+right} stroke={n===0?'#a6a0b7':'#e1dde6'}/></g>)}
          {commitments.map((e,i)=><path key={e.id} d={'M'+(left+i*step)+' 0V'+(bottom+12)} stroke="#e5e0eb" strokeWidth=".7"/>)}
          {groups.map(g=><g key={g.id}><path d={'M'+(left+g.indices[0]*step)+' 0V'+(bottom+12)} stroke="#c7c2d2"/><text x={(vx(g.indices[0])+vx(g.indices.at(-1)!))/2} y={h-10} fontSize="11" fontFamily="monospace" fontWeight={familyOf(active)===g.id?700:400} textAnchor="middle" fill={familyOf(active)===g.id?'#4e2b99':'#5e5a68'}>{g.id}</text></g>)}
          <path d={'M'+right+' 0V'+(bottom+12)} stroke="#c7c2d2"/>
          {commitments.map((e,i)=>{
            if(e.gap===null||e.conceptual===null||e.applied===null)return null
            const x=vx(i),a=vy(e.conceptual),b=vy(e.applied),half=step*.39
            return <g key={e.id}>
              <path d={'M'+x+' '+a+'V'+b} stroke={Math.abs(e.gap)>=.30?"#ae630e":"#a39ab7"} strokeWidth={Math.abs(e.gap)>=.30?3.5:1.8}/>
              <path d={'M'+(x-half)+' '+a+'H'+(x+half)} stroke="#007e79" strokeWidth="4.5"/>
              <path d={'M'+(x-half)+' '+b+'H'+(x+half)} stroke="#6240bf" strokeWidth="4.5"/>
              <circle cx={x} cy={a} r="4.7" fill="#007e79" stroke="white" strokeWidth="1.2"/>
              <rect x={x-3.6} y={b-3.6} width="7.2" height="7.2" fill="#6240bf" stroke="white" strokeWidth="1.1" transform={'rotate(45 '+x+' '+b+')'}/>
            </g>
          })}
        </svg>
        <div className="absolute inset-0" style={{bottom:(h-bottom-12)/h*100+'%'}}>
          {commitments.map((e,i)=><button key={e.id} type="button" disabled={e.gap===null} title={title(e)+(e.gap===null?' — no comparable evidence':'')} aria-label={'Inspect '+title(e)} aria-pressed={e.id===active.id} onMouseEnter={()=>{if(e.gap!==null)setSelected(e.id)}} onClick={()=>setSelected(e.id)} onFocus={()=>setSelected(e.id)} className="absolute inset-y-0 focus-visible:outline-violet-600 disabled:cursor-default" style={{left:(left+i*step)/w*100+'%',width:step/w*100+'%'}}/>)}
        </div>
      </div>
    </div>
    <div className="my-3 flex flex-wrap items-center justify-between gap-3 border-y border-[#ded9e5] py-4">
      <button type="button" onClick={()=>onInspect(active)} className="text-left font-semibold text-violet-800 hover:underline"><span className="mr-3 font-mono text-xs text-slate-500">{familyOf(active)}</span>{title(active)} ↗</button>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span className="text-[#007e79]">{capitalize(pole({...active,score:active.conceptual}))} {signed(active.conceptual)}</span>
        <span className="text-[#6240bf]">{capitalize(pole({...active,score:active.applied}))} {signed(active.applied)}</span>
        <strong className={Math.abs(active.gap!)>=.30?"text-amber-800":"text-violet-900"}>Change {signed(active.gap)} pts</strong>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm leading-6 text-slate-600 flex-1 min-w-[220px]">Hover or tap a column to inspect it. Longer lines indicate larger differences between principles and applied choices. Above zero leans toward {active.positive}; below zero toward {active.negative}. Blank columns lack comparable evidence. The 30-point highlight is descriptive, not a statistical significance test.</p>
      <select aria-label="Inspect principle and applied comparison" value={active.id} onChange={e=>inspect(e.target.value)} className="rounded-lg border border-gray-200 p-2.5 max-w-full text-sm">{comparable.map(e=><option key={e.id} value={e.id}>{familyOf(e)} — {title(e)}</option>)}</select>
    </div>
    {largeGaps.length>0&&<div className="mt-5 border-t border-[#ded9e5] pt-4">
      <h3 className="font-semibold text-slate-900">Largest gaps</h3>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">{largeGaps.slice(0,3).map(e=><button key={e.id} type="button" onClick={()=>inspect(e.id)} aria-pressed={active.id===e.id} className="rounded-lg border border-[#ead9bc] bg-[#fffaf1] px-3 py-3 text-left hover:border-amber-500 aria-pressed:ring-1 aria-pressed:ring-violet-500">
        <span className="flex items-baseline justify-between gap-2"><span className="text-xs font-mono text-slate-500">{familyOf(e)}</span><strong className="font-mono text-amber-800">{signed(e.gap)} pts</strong></span><span className="mt-1 block text-sm font-semibold text-slate-900">{title(e)}</span>
      </button>)}</div>
    </div>}
  </div>
}
type PatternEvaluation=ReturnType<typeof evaluatePatterns>['evaluations'][number]
function PatternOverlay({evaluations,commitments,preferred,onInspect}:{evaluations:PatternEvaluation[];commitments:Evidence[];preferred:string[];onInspect:(e:Evidence)=>void}){
  const ordered=[...evaluations].sort((a,b)=>a.pattern.name.localeCompare(b.pattern.name))
  const [selection,choose]=useState(ordered[0]?.pattern.id??'')
  const [scoped,setScoped]=useState(true)
  const [focus,setFocus]=useState('')
  const active=ordered.find(p=>p.pattern.id===selection)??ordered[0]
  if(!active)return null
  const terms=new Map(active.terms.map(t=>[t.id,t]))
  const scopedEvidence=active.terms.flatMap(t=>t.evidence?[t.evidence]:[])
  // A narrow defining term is an additional explicit point, never a substituted parent score.
  const whole=families.flatMap(f=>[...commitments.filter(e=>familyOf(e)===f.id),...scopedEvidence.filter(e=>familyOf(e)===f.id&&!commitments.some(c=>c.id===e.id))])
  const data=scoped?scopedEvidence:whole
  const current=data.find(e=>e.id===focus)??scopedEvidence[0]??data[0]
  if(!current||!data.length)return null
  const term=terms.get(current.id),w=1050,h=300,left=42,right=1044,top=13,bottom=258,step=(right-left)/data.length
  const x=(i:number)=>left+(i+.5)*step
  const y=(v:number)=>top+(1-v)*(bottom-top)/2
  const displayValue=(e:Evidence)=>e.score
  const dots=data.map((e,i)=>({x:x(i),y:displayValue(e)===null?null:y(displayValue(e)!)}))
  const reference=(direction:number)=>direction*RC3_GATE.floor
  const targets=data.map((e,i)=>({x:x(i),y:terms.has(e.id)?y(reference(terms.get(e.id)!.direction)):null}))
  const formatTerm=(t:PatternEvaluation['terms'][number])=>t.status==='supported'?'Corroborated':t.status==='contrary'?'Opposite position':t.status==='mixed'?'Mixed evidence':t.status==='insufficient'?'Incomplete evidence':t.status==='descriptive'?'Descriptive only':t.status==='weak'?'Limited corroboration':'Unobservable'
  const select=(id:string)=>{choose(id);setFocus('')}
  const supported=active.terms.filter(t=>t.status==='supported').length
  return <section className="mt-6 border-t border-[#ded9e8] pt-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-semibold">Waveform comparison</h3><select aria-label="Compare with political type" value={active.pattern.id} onChange={e=>select(e.target.value)} className="max-w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-medium">{ordered.map(p=><option key={p.pattern.id} value={p.pattern.id}>{p.pattern.name}</option>)}</select></div>
    <p className="mt-3 text-sm text-slate-700">{active.pattern.summary} <strong className="text-violet-900">{supported} of {active.terms.length} defining commitments corroborated.</strong></p>
    <div className="mt-5 flex justify-between flex-wrap gap-3 text-sm font-semibold"><span className="text-violet-700">● You</span><span className="text-teal-800">◆ {active.pattern.name} — qualification floor</span></div>
    <p className="mt-2 text-xs text-slate-600">{active.terms.length} defining commitments · {supported} corroborated</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Waveform scope" className="inline-flex max-w-full rounded-lg border border-[#ded9e8] bg-[#f7f5fb] p-1 text-sm">
        <button type="button" aria-pressed={scoped} onClick={()=>{setScoped(true);setFocus('')}} className={'rounded-md px-3 py-2 font-medium transition-colors '+(scoped?'bg-white shadow-sm text-violet-800':'text-slate-600 hover:text-violet-800')}>Defining commitments</button>
        <button type="button" aria-pressed={!scoped} onClick={()=>{setScoped(false);setFocus('')}} className={'rounded-md px-3 py-2 font-medium transition-colors '+(!scoped?'bg-white shadow-sm text-violet-800':'text-slate-600 hover:text-violet-800')}>Full profile</button>
      </div>
      <span className="text-xs text-slate-500">{scoped?'Showing '+active.terms.length+' required commitments':'Showing defining commitments in the context of your full signature'}</span>
    </div>
    <div className="mt-4 overflow-x-auto pb-2" tabIndex={0} aria-label="Scrollable archetype comparison">
      <div className={'relative '+(scoped?'min-w-[300px]':'min-w-[930px]')}>
        <svg viewBox={'0 0 '+w+' '+h} className="w-full block" role="img" aria-label="Your measured signature overlaid with the directional requirements of the selected political type">
          {[1,.5,0,-.5,-1].map(n=><g key={n}><text x={left-8} y={y(n)+4} fontSize="11" fontFamily="monospace" textAnchor="end" fill="#625b76">{signed(n)}</text><path d={'M'+left+' '+y(n)+'H'+right} stroke={n===0?'#a39ab7':'#e5e0eb'}/></g>)}
          {data.map((e,i)=>{
            const t=terms.get(e.id)
            return <g key={e.id}>
              {t&&<rect x={left+i*step+2} width={step-4} y={top} height={bottom-top} fill="#dceeea" opacity=".9"/>}
              {e.id===current.id&&<rect x={left+i*step+1} width={step-2} y={top} height={bottom-top} fill="#9076dc" fillOpacity=".09" stroke="#896bce"/>}
              <path d={'M'+(left+i*step)+' '+top+'V'+bottom} stroke="#e6e1eb"/>

              <text x={x(i)} y={h-16} fontSize={scoped?13:10} textAnchor="middle" fill={t?'#007e79':'#686276'} fontWeight={t?700:400}>{scoped?familyOf(e)+' · '+(i+1):i===0||familyOf(e)!==familyOf(data[i-1])?familyOf(e):''}</text>
            </g>
          })}
          {data.map((e,i)=>{const t=terms.get(e.id),v=displayValue(e);return t&&v!==null?<path key={e.id} d={'M'+x(i)+' '+y(v)+'V'+y(reference(t.direction))} stroke="#bbb0d1" strokeDasharray="3 3" strokeWidth="1.4"/>:null})}
          <path d={smoothWavePath(dots)} fill="none" stroke="#6540ce" strokeWidth="3.75" strokeLinecap="round"/>
          <path d={smoothWavePath(targets)} fill="none" stroke="#007e79" strokeWidth="3" strokeDasharray="8 5" strokeLinecap="round"/>
          {data.map((e,i)=>{const t=terms.get(e.id),v=displayValue(e);return <g key={e.id}>
            {t&&<rect x={x(i)-5.5} y={y(reference(t.direction))-5.5} width="11" height="11" fill="#007e79" stroke="white" strokeWidth="1" transform={'rotate(45 '+x(i)+' '+y(reference(t.direction))+')'}/>}
            {v!==null&&<circle cx={x(i)} cy={y(v)} r={e.id===current.id?7:4.5} fill={e.status==='backed'?'#6540ce':'white'} stroke={e.id===current.id?'#49219f':'#6540ce'} strokeWidth={e.id===current.id?2.5:1.6}/>}
          </g>})}
        </svg>
        <div className="absolute inset-0" style={{bottom:(h-bottom)/h*100+'%'}}>{data.map((e,i)=><button key={e.id} type="button" aria-label={'Inspect '+title(e)+(terms.has(e.id)?', defining commitment':', not specified by this type')} aria-pressed={e.id===current.id} onMouseEnter={()=>setFocus(e.id)} onFocus={()=>setFocus(e.id)} onClick={()=>setFocus(e.id)} className="absolute inset-y-0 focus-visible:outline-violet-600" style={{left:(left+i*step)/w*100+'%',width:step/w*100+'%'}}/>)}</div>
      </div>
    </div>
    <div className="border-y border-[#ded9e8] py-3 flex flex-wrap items-start justify-between gap-3">
      <div><button className="font-semibold text-violet-800 hover:underline" onClick={()=>onInspect(current)}>{title(current)} ↗</button><p className="mt-1 text-sm text-slate-600">{position(current)}</p></div>
      <div className="text-sm"><p className="text-violet-800 font-semibold">You {signed(current.score)}</p>{term?<><p className="text-teal-800">Required: {capitalize(term.direction>0?current.positive:current.negative)}</p><p className="font-semibold text-slate-700">{formatTerm(term)}</p></>:<p className="text-slate-500">This type does not take a position on this issue.</p>}</div>
    </div>
    <p className="mt-3 text-xs text-slate-500">Shaded columns are the actual defining terms. The teal dashed waveform marks the minimum directional gate (±15), not an archetype target or fit score. Both wording directions and all evidence requirements must still pass. Gaps in the teal line mark undefined positions. </p>
    <div className="mt-5 divide-y divide-gray-200">
      {active.terms.map((t,i)=><div key={t.id} className="py-3"><button type="button" onClick={()=>{setScoped(true);setFocus(t.id)}} className="w-full text-left flex flex-wrap items-start justify-between gap-2"><span className="font-medium text-slate-900">{i+1}. {t.evidence?title(t.evidence):t.id}</span><span className={'text-xs font-semibold '+(t.status==='supported'?'text-teal-800':t.status==='contrary'?'text-amber-800':'text-slate-500')}>{formatTerm(t)}</span></button>{t.evidence&&<p className="mt-1 text-sm text-slate-600">Requires {capitalize(t.direction>0?t.evidence.positive:t.evidence.negative)} · Your reading {signed(t.evidence.score)}</p>}{t.source&&<details className="mt-2 text-xs text-slate-600"><summary className="cursor-pointer font-medium text-violet-700">Sources and definition</summary><p className="mt-1">{t.justification}</p><a className="underline" href={t.source} target="_blank" rel="noreferrer">{t.locator}</a></details>}</div>)}
    </div>
    <p className="mt-3 text-sm text-slate-600">{active.pattern.scope}</p>
  </section>
}
function EvidenceRow({e,subtopics,answers,highlight=false}:{e:Evidence;subtopics:Evidence[];answers:OrdinaryResponses;highlight?:boolean}){
  return <details className={'group border-b border-[#e5e0eb] last:border-b-0 '+(highlight?'bg-[#f8f6ff]':'')}>
    <summary className="list-none cursor-pointer py-4 px-1 sm:px-3 flex items-start gap-3 [&::-webkit-details-marker]:hidden">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h3 className="font-semibold text-slate-900">{title(e)}</h3><span className={'text-xs '+(e.status==='backed'?'text-teal-700':hasSplit(e)||e.status==='mixed'?'text-amber-800':'text-slate-500')}>{hasSplit(e)?'Varies by issue':statusText[e.status]}</span></div>
        <p className={"mt-1 text-sm font-semibold "+scoreTone(e.score)}>{position(e)}</p>
        <div className="mt-4 max-w-2xl"><div className="flex justify-between gap-3 mb-2 text-xs font-medium"><span className={poleTone(e.score,-1)}>{capitalize(e.negative)}</span><span className={"text-right "+poleTone(e.score,1)}>{capitalize(e.positive)}</span></div><Marker score={e.score}/><div className="flex justify-center mt-2 text-xs text-slate-500">Balanced</div></div>
      </div>
      <span className={"font-mono text-2xl font-bold whitespace-nowrap pt-1 "+scoreTone(e.score)}>{signed(e.score)}</span><span aria-hidden="true" className="pt-1 text-violet-700 group-open:rotate-90 transition-transform">›</span>
    </summary>
    <div className="px-3 pb-5 space-y-3 text-sm text-slate-700">
      {hasSplit(e)&&<div className="analysis-finding"><p className="font-semibold">Where your answers differ</p>{subtopics.filter(c=>e.exceptions.includes(c.id)||e.contraryScopes.includes(c.id)).map(c=><p key={c.id} className="mt-1">{position(c)} <span className="text-xs text-slate-500">({c.observed}/{c.total} answers)</span></p>)}</div>}
      <p><strong>{statusText[e.status]}.</strong> {e.observed} numeric answers; {e.unsure} unsure, {e.skipped} skipped.</p>
      {e.reasons.map(r=><p key={r}>{r}</p>)}
      {e.boundary&&<p>{e.boundary}</p>}
      <details className="border-t border-gray-200 pt-3">
        <summary className="cursor-pointer font-semibold text-violet-700">Specific positions and question evidence</summary>
        <p className="mt-3 text-xs text-slate-500">Oriented wording means: {e.keyMeans.map(signed).join(' / ')}. These describe answers, not confidence. Concepts {signed(e.conceptual)} · Applications {signed(e.applied)}{e.gap!==null?' · Gap '+signed(e.gap):' · No comparable gap'}</p>
        {subtopics.map(c=><div key={c.id} className="mt-4 border-t border-gray-200 pt-3"><p className="font-medium">{position(c)}</p><p className="text-xs text-slate-500">{c.observed}/{c.total} answers · {statusText[c.status]}</p>
          <details className="mt-2"><summary className="cursor-pointer text-xs text-violet-700">Show underlying answers</summary>{rc3Bank.items.filter(q=>q.claimId===c.id).map(q=><div key={q.slot} className="mt-3 border-l-2 border-[#e5def7] pl-3"><p>{q.question}</p>{q.premise&&<p className="text-xs text-slate-500 mt-1">{q.premise}</p>}<p className="text-xs font-medium text-violet-800 mt-1">{answerLabel(answers[q.slot])}</p></div>)}</details>
        </div>)}
      </details>
    </div>
  </details>
}
const tabs=[['overview','Overview'],['positions','Positions'],['priorities','Value priorities'],['practice','Ideals vs. practice'],['types','Political types'],['people','People matches'],['analysis','Deeper analysis']] as const
type Tab=typeof tabs[number][0]
export default function Rc3Results({answers,priority,seed,patterns=rc3CandidatePatterns,sample,savedProfile,initialTab='overview'}:{answers:OrdinaryResponses;priority:Record<string,PriorityAnswer|undefined>;seed:string;patterns?:Rc3Pattern[];sample?:string;savedProfile?:Rc3Profile;initialTab?:Tab}){
  const profile=useMemo(()=>savedProfile??interpretRc3(answers),[answers,savedProfile])
  const alignment=useMemo(()=>rc3Alignment(profile,answers),[profile,answers])
  const priorityReport=useMemo(()=>rc3PriorityReport(seed,priority,profile),[seed,priority,profile])
  const priorities=priorityReport.filter(p=>p.answer!==undefined)
  const matches=useMemo(()=>evaluatePatterns(profile,patterns,true),[profile,patterns])
  const [tab,setTab]=useState<Tab>(initialTab)
  const [peopleAdded,setPeopleAdded]=useState<string[]>([])
  const [family,setFamily]=useState('C2')
  const [dimensionDetail,setDimensionDetail]=useState(false)
  const [filter,setFilter]=useState<'all'|'backed'|'other'>('all')

  // A cross-family commitment is shown in each family only through that family's own narrower evidence; never duplicate its pooled score.
  const positions=[...profile.commitments.flatMap(e=>new Set(e.scopes.map(s=>scopeFamily.get(s))).size>1?profile.scopes.filter(s=>e.scopes.includes(s.id)):[e]),...profile.unpooled]
  const strongest=profile.commitments.filter(e=>e.status==='backed').sort((a,b)=>strength(b)-strength(a)).slice(0,3)
  const splits=profile.commitments.filter(e=>e.status==='mixed'||hasSplit(e)).sort((a,b)=>Number(b.status==='mixed')-Number(a.status==='mixed')||b.contraryScopes.length-a.contraryScopes.length||b.exceptions.length-a.exceptions.length)
  const unclear=profile.commitments.filter(e=>e.status==='weak'&&!hasSplit(e)).sort((a,b)=>strength(a)-strength(b))
  const incomplete=profile.commitments.filter(e=>e.observed<e.total).sort((a,b)=>Number(b.status==='insufficient')-Number(a.status==='insufficient')||a.observed/a.total-b.observed/b.total)
  const structurallyLimited=profile.commitments.filter(e=>e.status==='descriptive')
  
  const selected=matches.selected.filter(id=>patterns.some(p=>p.id===id&&p.status==='approved')).map(id=>matches.evaluations.find(e=>e.pattern.id===id)!)
  const familyInfo=families.find(f=>f.id===family)!
  const showFamily=(id:string)=>{setFamily(id);setFilter('all');setDimensionDetail(true);setTab('positions')}
  const showEvidence=(e:Evidence)=>showFamily(familyOf(e)??family)
  const subtopics=(e:Evidence)=>profile.scopes.filter(s=>e.scopes.includes(s.id))
  const grouped=positions.filter(e=>inFamily(e,family)).filter(e=>filter==='all'||(filter==='backed')===(e.status==='backed'))
  return <section className="space-y-6 text-slate-900">
    <header className="space-y-3">
      <span className="paper-kicker">Polyaxis / 18 dimensions</span>
      <h1>{sample?'Sample profile':'Your profile'}</h1>
      {sample&&<p className="text-sm text-slate-600">Fictional respondent <strong>{sample}</strong> · {priorities.length?"Complete illustrative profile; priority responses were separately authored for this demo.":"Ordinary answers only. Priority choices were not collected."}</p>}
      <nav aria-label="Profile sections" className="overflow-x-auto"><ul className="flex gap-1 border-b border-gray-200 min-w-max">{tabs.map(([id,label])=><li key={id}><button type="button" aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);if(id==='positions')setDimensionDetail(false)}} className={'px-3 sm:px-4 py-3 min-h-[44px] text-sm font-medium whitespace-nowrap border-b-2 -mb-px '+(tab===id?'border-violet-600 text-violet-700':'border-transparent text-gray-500 hover:text-violet-700')}>{label}</button></li>)}</ul></nav>
    </header>
    {tab==='overview'&&<>
      <div className="profile-lead min-w-0 p-5 sm:p-8">
        <Signature commitments={profile.commitments} onSelect={showFamily}/>
        <AlignmentSummary alignment={alignment} onInspect={()=>setTab('practice')}/>
      </div>
      <section className="rounded-xl bg-white shadow-sm p-5 sm:p-6">
        <h2 className="text-2xl">Your responses</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <ResponseBreakdown label="Position questions" total={profile.quality.total} answered={profile.quality.observed} unsure={profile.quality.unsure} skipped={profile.quality.skipped}/>
          <div className="border-t border-slate-200 pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <ResponseBreakdown label="Value priority questions" total={priorityReport.length} answered={priorities.filter(p=>p.answer!==null&&p.answer!=='skip').length} unsure={priorities.filter(p=>p.answer===null).length} skipped={priorities.filter(p=>p.answer==='skip').length}/>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">Neutral answers count as answered. Not sure, skipped and unanswered questions do not contribute to position scores.</p>
        {profile.quality.allSame&&<p className="mt-2 text-xs text-amber-800">All numeric responses use the same option. Check if the wording reflects your views.</p>}
      </section>
      <section className="rounded-xl bg-white shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-2xl">{strongest.length?'Your clearest positions':'Your positions at a glance'}</h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span><strong className="text-slate-900">{profile.commitments.filter(e=>e.status==='backed').length}</strong> corroborated commitments</span></div>
        </div>
        {strongest.length?<ul className="mt-4 grid gap-3 md:grid-cols-3">{strongest.map(e=><li key={e.id} className="border-t border-[#ded9e8] pt-3"><button type="button" onClick={()=>showEvidence(e)} className="text-left hover:underline"><span className="block text-xs text-slate-500 mb-1">{title(e)}</span><strong className="font-semibold">{belief(e)?"You "+belief(e)+".":capitalize(pole(e))}</strong></button></li>)}</ul>:<p className="mt-3 text-sm text-slate-600">No broader commitment is corroborated yet. Your descriptive answers are available in Positions.</p>}
      </section>
      <Rc3Answers answers={answers} profile={profile} onSelect={showFamily}/>
      <section className="rounded-xl bg-white shadow-sm p-5 sm:p-6">
        <h2 className="text-2xl">Mixed views and evidence gaps</h2>
        <p className="mt-2 text-sm text-slate-600">Different answers across issues, weak directional evidence and unanswered questions mean different things. A commitment may appear in more than one group.</p>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <div className="border-t border-[#ded9e8] pt-3">
            <h3 className="flex items-center justify-between gap-2 font-semibold text-slate-900">Context-dependent <span className="font-mono text-amber-800 text-lg">{splits.length}</span></h3>
            {splits.length?<div className="mt-2 divide-y divide-gray-200">{splits.slice(0,2).map(e=><button key={e.id} type="button" onClick={()=>showEvidence(e)} className="block w-full py-2 text-left hover:underline"><span className="block text-sm font-semibold">{title(e)}</span><span className="block text-sm text-slate-600 mt-1">{e.status==='mixed'?'Answers point in different directions.':'Your broader position has exceptions.'}</span>{subtopics(e).filter(c=>e.exceptions.includes(c.id)||e.contraryScopes.includes(c.id)).slice(0,2).map(c=><span key={c.id} className="block mt-1 text-xs text-slate-600">{position(c)}</span>)}</button>)}</div>:<p className="mt-2 text-sm text-slate-600">No mixed readings or scope-level exceptions.</p>}
          </div>
          <div className="border-t border-[#ded9e8] pt-3">
            <h3 className="flex items-center justify-between gap-2 font-semibold text-slate-900">Unclear direction <span className="font-mono text-slate-600 text-lg">{unclear.length}</span></h3>
            {unclear.length?<div className="mt-2 divide-y divide-gray-200">{unclear.slice(0,2).map(e=><button key={e.id} type="button" onClick={()=>showEvidence(e)} className="block w-full py-2 text-left hover:underline"><span className="block text-sm font-semibold">{title(e)}</span><span className="block text-sm text-slate-600 mt-1">{position(e)}</span><span className="block text-xs text-slate-500 mt-1">Direction not independently corroborated</span></button>)}</div>:<p className="mt-2 text-sm text-slate-600">No weak directional readings without exceptions.</p>}
          </div>
          <div className="border-t border-[#ded9e8] pt-3">
            <h3 className="flex items-center justify-between gap-2 font-semibold text-slate-900">Incomplete answers <span className="font-mono text-slate-600 text-lg">{incomplete.length}</span></h3>
            {incomplete.length?<div className="mt-2 divide-y divide-gray-200">{incomplete.slice(0,2).map(e=><button key={e.id} type="button" onClick={()=>showEvidence(e)} className="block w-full py-2 text-left hover:underline"><span className="block text-sm font-semibold">{title(e)}</span><span className="block text-sm text-slate-600 mt-1">{e.observed} of {e.total} numeric answers</span><span className="block text-xs text-slate-500">{statusText[e.status]}</span><span className="mt-2 block h-1.5 rounded-full bg-slate-200"><span className="block h-full rounded-full bg-violet-600" style={{width:e.observed/e.total*100+'%'}}/></span></button>)}</div>:<p className="mt-2 text-sm text-slate-600">All broader commitments have complete numeric responses.</p>}
          </div>
        </div>
        {structurallyLimited.length>0&&<p className="mt-4 text-xs text-slate-500">{structurallyLimited.length} commitments are descriptive-only because the question coverage or grouping itself is limited, not because you answered incorrectly.</p>}
        <button type="button" onClick={()=>{setDimensionDetail(false);setTab('positions')}} className="mt-4 text-sm text-violet-700 font-semibold hover:underline">Explore all positions and evidence →</button>
      </section>
      <section>
        <div className="rounded-xl bg-white shadow-sm p-5 sm:p-6">
          <h2 className="text-2xl">Political types</h2>
          <p className="mt-2 text-sm text-slate-600">Compare the positions each political tradition calls for against your own answers. Automatic type assignments are pending review.</p>
          {selected.length?<ul className="mt-4 divide-y divide-gray-200">{selected.map(p=><li key={p.pattern.id} className="py-3 first:pt-0"><b>{p.pattern.name}</b><p className="mt-1 text-sm text-slate-600">{p.pattern.summary}</p></li>)}</ul>:<p className="mt-4 text-sm text-slate-600">No type has been assigned.</p>}
          <button onClick={()=>setTab('types')} className="mt-3 text-sm font-semibold text-violet-700">Compare political traditions →</button>
        </div>
      </section>
      <div className="border-t border-[#dcd6e8] pt-4 flex flex-wrap gap-5 text-sm"><button onClick={()=>{setDimensionDetail(false);setTab('positions')}} className="font-semibold text-violet-700">Explore all 18 dimensions →</button><button onClick={()=>setTab('practice')} className="font-semibold text-violet-700">Compare principles and applications →</button>{priorities.length>0&&<button onClick={()=>setTab('priorities')} className="font-semibold text-violet-700">See choices under pressure →</button>}</div>
    </>}
    {tab==='positions'&&!dimensionDetail&&<DimensionSummary positions={positions} answers={answers} profile={profile} onSelect={showFamily}/>}
    {tab==='positions'&&dimensionDetail&&<><button type="button" onClick={()=>setDimensionDetail(false)} className="text-sm font-semibold text-violet-700">← All 18 dimensions</button><div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] items-start">
      <aside className="min-w-0">
        <label htmlFor="rc3-dimension" className="block text-sm font-semibold mb-2">Dimension</label>
        <select id="rc3-dimension" value={family} onChange={e=>setFamily(e.target.value)} className="w-full rounded-lg border border-gray-200 p-3 lg:hidden">{families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
        <div className="hidden lg:block space-y-0.5">{families.map(f=><button key={f.id} type="button" aria-current={f.id===family?'true':undefined} onClick={()=>setFamily(f.id)} className={'w-full text-left py-2.5 px-3 rounded-lg text-sm '+(f.id===family?'bg-[#eae4ff] text-violet-900 font-semibold':'text-slate-600 hover:bg-white')}><span className="inline-block w-9 font-mono text-xs text-slate-500">{f.id}</span>{f.name}</button>)}</div>
      </aside>
      <section className="rounded-xl shadow-sm bg-white p-5 sm:p-7 min-w-0">
        <h2 className="text-3xl">{familyInfo.name}</h2>
        <p className="mt-2 text-sm text-slate-600">Separate positions within this dimension. Expand any row to inspect its specific issues and answers.</p>
        <div className="flex flex-wrap gap-2 mt-4 mb-2">{([['all','All positions'],['backed','Corroborated'],['other','Other evidence']] as const).map(([v,label])=><button key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)} className={'rounded-full px-3 py-1.5 min-h-[36px] text-xs font-medium border '+(filter===v?'bg-[#eee9ff] border-violet-400 text-violet-900':'border-gray-200 text-slate-600')}>{label}</button>)}</div>
        {grouped.length?grouped.map(e=><EvidenceRow key={e.id} e={e} subtopics={subtopics(e)} answers={answers}/>):<p className="mt-5 text-sm text-slate-600">No positions in this filter.</p>}
      </section>
    </div></>}
    {tab==='practice'&&<section className="rounded-xl bg-white shadow-sm p-5 sm:p-7">
      <h2 className="text-3xl">Ideals vs. practice</h2><p className="mt-2 text-sm text-slate-600">Compare principle and applied responses when both wording directions are represented. Differences depend on context; they are not automatically contradictions.</p>
      <AlignmentSummary alignment={alignment}/>
      <RegisterSignature commitments={families.flatMap(f=>profile.commitments.filter(e=>familyOf(e)===f.id))} onInspect={showEvidence}/>
    </section>}
    {tab==='priorities'&&<Rc3Priorities priority={priority} seed={seed} profile={profile} sample={sample}/>}
    {tab==='people'&&<Rc3PeopleMatches answers={answers} added={peopleAdded} setAdded={setPeopleAdded}/>}
    {tab==='analysis'&&<section className="rounded-xl bg-white shadow-sm p-5 sm:p-7">
      <h2 className="text-3xl">Deeper analysis</h2>
      <p className="mt-2 text-sm text-slate-600">{sample?'Illustrative report based on this sample’s actual ordinary answers. No AI request was made.':'Based on your recorded answers.'}</p>
      {strongest[0]&&<article className="mt-5 bg-violet-50 rounded-xl border border-violet-200 p-5"><h3 className="text-xl font-semibold">{title(strongest[0])}</h3><p className="mt-2">{position(strongest[0])}</p><p className="mt-2 text-sm text-slate-600">Both wording directions support this reading across {strongest[0].contexts} contexts.</p><button onClick={()=>showEvidence(strongest[0])} className="mt-3 text-sm text-violet-700 font-semibold underline">See the supporting answers</button></article>}
      <h3 className="text-xl font-semibold mt-7">Where your answers fit together or pull apart</h3>
      {(() => {
        const gap=[...profile.commitments].filter(e=>e.gap!==null&&Math.abs(e.gap)>=.30).sort((a,b)=>Math.abs(b.gap!)-Math.abs(a.gap!))[0]
        const findings=[...(splits.length?[splits[0]]:[]),...(gap&&gap.id!==splits[0]?.id?[gap]:[])]
        return findings.length?findings.map(e=><article key={e.id} className="mt-4 border-t border-gray-200 pt-4">
          <h4 className="font-semibold">{title(e)}</h4>
          <p className="mt-2 text-sm">{hasSplit(e)||e.status==='mixed'?'Your response pattern varies by context or wording. Explore the specific issues before drawing a conclusion.':position(e)}</p>
          {e.gap!==null&&Math.abs(e.gap)>=.30&&<p className="mt-2 text-sm text-slate-700">Principles {signed(e.conceptual)}; applied choices {signed(e.applied)}. The {Math.abs(Math.round(e.gap*100))}-point difference may reflect the situations or costs described.</p>}
          <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-violet-700">Compare supporting answers</summary>{rc3Bank.items.filter(q=>e.scopes.includes(q.claimId)).map(q=><div key={q.slot} className="mt-3 border-l-2 border-violet-200 pl-3"><p className="text-xs text-slate-500">{q.itemType==='conceptual'?'Principle':'Applied'} · Q{q.slot}</p><p>{q.question}</p>{q.premise&&<p className="text-slate-600">{q.premise}</p>}<strong className="block mt-1 text-violet-800">{answerLabel(answers[q.slot])}</strong></div>)}</details>
          <details className="mt-4 border border-violet-200 rounded-lg p-3 text-sm"><summary className="cursor-pointer font-semibold text-violet-800">A follow-up question</summary><p className="mt-2">What conditions would change your answer on {title(e).toLowerCase()}? Are there circumstances where the other position would take precedence, or does your answer depend on how the question is framed?</p></details>
        </article>):<p className="mt-3 text-sm text-slate-600">No major register gap or scope-level split stood out.</p>
      })()}
      {incomplete.length>0&&<div className="mt-6 border-t border-gray-200 pt-4"><h3 className="font-semibold">Topics to clarify</h3><p className="mt-2 text-sm text-slate-600">You have missing or unsure responses on {incomplete.length} broader commitments. That does not establish a knowledge gap or avoidance.</p><button className="mt-2 text-sm text-violet-700 font-semibold" onClick={()=>showEvidence(incomplete[0])}>Explore {title(incomplete[0])} →</button></div>}
      <p className="mt-6 text-xs text-slate-500">This analysis uses your recorded answers. No external AI service receives your responses.</p>
    </section>}
    {tab==='types'&&<section className="rounded-xl bg-white shadow-sm p-5 sm:p-7">
      <h2 className="text-3xl">Political types</h2><p className="mt-2 text-sm text-slate-600">Choose a tradition to inspect its proposed criteria. These comparisons are exploratory and do not assign a type.</p>
      <PatternOverlay evaluations={matches.evaluations} commitments={profile.commitments} preferred={[]} onInspect={showEvidence}/>

    </section>}
    <footer className="text-xs text-slate-500 border-t border-[#ded9e8] pt-4">Polyaxis V3 · <Link className="text-violet-700 underline" href="/methodology">Methodology</Link></footer>
  </section>
}
