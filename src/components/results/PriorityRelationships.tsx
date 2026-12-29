import {useState} from 'react'
import {preferredSide,summarizePriorities} from '@/lib/v3/rc3-priority-summary'

type Report=ReturnType<typeof summarizePriorities>
type Row=Report['rows'][number]
type Pattern=Report['patterns'][number]
type Mode='patterns'|'conflicts'|'changes'|'all'

const strokeFor=(answer:Row['d']['answer'])=>Math.abs(Number(answer))===2?4:1.7

function ArrowLegend(){
  return <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-3 text-xs text-violet-100">
    <span>Arrows point to what came first.</span>
    {([1,2] as const).map(strength=><span key={strength} className="inline-flex items-center gap-2">
      <svg aria-hidden="true" width="44" height="14" viewBox="0 0 44 14">
        <path d="M1 7H35" stroke="#91ecdc" strokeWidth={strokeFor(strength)}/>
        <path d="M34 1L44 7L34 13Z" fill="#91ecdc"/>
      </svg>
      {strength===1?'Prefer':'Strongly prefer'}
    </span>)}
  </div>
}

function response(p:Row['d']){
  if(p.answer===0)return 'Equal priority'
  if(p.answer==='reject')return 'Neither option worked'
  if(p.answer==='skip')return 'Skipped'
  if(p.answer===null)return 'Not sure'
  if(typeof p.answer==='string')return 'Only this mattered'
  return Math.abs(p.answer??0)===2?'Strong preference':'Preference'
}

function Fan({pattern,active,choose}:{pattern:Pattern;active:Row;choose:(id:string)=>void}){
  const n=pattern.total
  return <div className="grid grid-cols-[33%_21%_46%] items-center py-3">
    <div className="flex min-h-28 flex-col justify-center rounded-xl border border-[#bcafe0] bg-[#3c305a] px-2 py-5 text-center sm:px-4">
      <div className="break-words text-sm font-semibold leading-tight sm:text-lg">{pattern.name}</div>
      <div className="mt-2 font-mono text-2xl text-[#aef3e3]">{pattern.wins}/{n}</div>
    </div>
    <div className="relative h-full" aria-hidden="true">
      {pattern.cases.map((r,i)=>{
        const towardTheme=r.choice===pattern.sides[i]
        const y=(i+.5)*100,origin=n*50+(i-(n-1)/2)*Math.min(35,110/(n-1))
        const selected=active===r
        const color=selected?'#91ecdc':'#b1a4cd'
        const width=strokeFor(r.d.answer)
        return <div key={r.d.id} className="pointer-events-none absolute inset-0">
          <svg className="h-full w-full" viewBox={'0 0 100 '+n*100} preserveAspectRatio="none">
            <path d={'M'+(towardTheme?4:0)+' '+origin+' C48 '+origin+' 52 '+y+' '+(towardTheme?100:96)+' '+y} fill="none" stroke={color} strokeWidth={width} vectorEffect="non-scaling-stroke"/>
          </svg>
          <span className="absolute -translate-y-1/2" style={{top:(towardTheme?origin:y)/n+'%',left:towardTheme?0:undefined,right:towardTheme?undefined:0,borderTop:'6px solid transparent',borderBottom:'6px solid transparent',[towardTheme?'borderRight':'borderLeft']:'10px solid '+color}}/>
        </div>
      })}
    </div>
    <div className="grid gap-2" style={{gridTemplateRows:'repeat('+n+',minmax(0,1fr))'}}>
      {pattern.cases.map((r,i)=><button key={r.d.id} type="button" aria-pressed={active===r} onClick={()=>choose(r.d.id)}
        aria-label={r.d.topic+': '+r.labels[r.choice!]+' over '+r.labels[1-r.choice!]+', '+response(r.d)} className="min-h-16 rounded-lg border border-white/25 bg-white/5 px-2 py-2 text-left hover:bg-white/10 aria-pressed:border-[#91ecdc] aria-pressed:bg-[#91ecdc]/10 sm:px-4">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-200">{r.d.topic}</span>
        <span className="block text-sm font-semibold leading-tight sm:text-base">{r.labels[1-pattern.sides[i]]}</span>
      </button>)}
    </div>
  </div>
}

function Pair({row}:{row:Row}){
  const answers=row.changed&&row.a?[row.a,row.d]:[row.d]
  return <div className="my-5 grid grid-cols-[32%_36%_32%] items-stretch">
    {[0,1].map(i=><div key={i} className="flex items-center justify-center rounded-xl border border-[#bcafe0] bg-[#3c305a] px-1 py-4 text-center text-sm font-semibold leading-snug sm:px-4 sm:text-lg" style={{gridColumn:i===0?1:3,gridRow:1}}>{row.labels[i]}</div>)}
    <div className="col-start-2 row-start-1 flex flex-col justify-center gap-5 py-2">
      {answers.map(p=>{
        const side=preferredSide(p.normalized)
        return <div key={p.id} className="text-center text-xs font-medium text-violet-100">
          <div>{p.kind==='agenda'?'Policy':'Scenario'}</div>
          {side!==null&&<svg aria-hidden="true" viewBox="0 0 100 16" preserveAspectRatio="none" className="my-1 h-4 w-full" style={{transform:side===0?'rotate(180deg)':undefined}}>
            <path d="M0 8H96" stroke="#91ecdc" strokeWidth={strokeFor(p.answer)}/>
            <path d="M90 2L100 8L90 14Z" fill="#91ecdc"/>
          </svg>}
          <div className="px-1 text-[11px] text-teal-100">{response(p)}</div>
        </div>
      })}
    </div>
  </div>
}

function takeaway(row:Row,conflict:boolean){
  const {d,choice,changed,labels}=row
  if(conflict){
    if(choice===null)return 'You backed both values separately. This answer leaves their priority open.'
    if(d.source==='D45'&&choice===0)return 'You support both local control and wildlife protection. When a town approved building across the only migration route, you put wildlife first.'
    return 'You backed both values separately. Here, '+labels[choice].toLowerCase()+' took priority over '+labels[1-choice].toLowerCase()+'.'
  }
  if(!changed||choice===null)return d.topic
  if(d.source==='D33'&&choice===0)return 'You favored letting voters decide. When the vote excluded noncitizens with equal losses, you chose to override it.'
  if(d.source==='D37'&&choice===1)return 'You favored enforcing the hearing deadline. With evidence of immediate danger, you allowed one extra day of detention.'
  if(d.source==='D43'&&choice===1)return 'You favored protecting owners from forced sales. When an appeal meant accepting international jurisdiction, you kept the decision domestic.'
  return 'You put '+labels[1-choice].toLowerCase()+' first in the policy question. In this scenario, you chose '+labels[choice].toLowerCase()+'.'
}

function Evidence({row}:{row:Row}){
  const {d,a,choice,conflict,changed}=row
  const action=(p:Row['d'])=>p.answer==='onlyA'?p.left:p.answer==='onlyB'?p.right:p.chosen??response(p)
  return <div aria-live="polite" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
    <div className="flex flex-wrap items-center gap-2">
      <h4 className="text-lg font-bold">{d.topic}</h4>
      {conflict&&<span className="rounded-full bg-violet-100 px-2 py-1 text-xs font-semibold text-violet-900">Value conflict</span>}
      {changed&&<span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Priority reversal</span>}
    </div>
    {changed&&a&&<p className="mt-2 text-sm text-slate-700"><strong>Policy choice</strong> · {action(a)}</p>}
    <p className="mt-2 text-sm leading-relaxed text-slate-700">{d.stem}</p>
    <p className="mt-3 border-l-2 border-violet-500 pl-3 font-semibold text-slate-900">{response(d)} · {choice===null?row.labels.join(' / '):action(d)}</p>
    {choice===null&&<p className="mt-2 text-sm">{d.left} / {d.right}</p>}
    {!changed&&a&&<p className="mt-3 text-sm text-slate-600">Policy choice · {action(a)}</p>}
  </div>
}

export default function PriorityRelationships({report}:{report:Report}){
  const {rows,patterns,decided}=report
  const [mode,setMode]=useState<Mode>(patterns.length?'patterns':'all')
  const [theme,setTheme]=useState('')
  const [focus,setFocus]=useState('')
  const [more,setMore]=useState(false)
  const pattern=patterns.find(p=>p.name===theme)??patterns[0]
  const conflicts=rows.filter(r=>r.conflict)
  const changes=rows.filter(r=>r.changed)
  const cases=mode==='patterns'?pattern?.cases??[]:mode==='conflicts'?conflicts:mode==='changes'?changes:rows
  const row=cases.find(r=>r.d.id===focus)??cases[0]
  const tabs:[Mode,string,string][]=[
    ['patterns','What comes first?',patterns.length+' recurring values'],
    ['conflicts','What gives way?',conflicts.length+' value conflict'+(conflicts.length===1?'':'s')],
    ['changes','When does it change?',changes.length+' priority reversal'+(changes.length===1?'':'s')],
  ]
  const fan=mode==='patterns'&&pattern
  return <>
    <div className="my-4 grid gap-2 sm:grid-cols-3">
      {tabs.map(([key,title,detail])=><button key={key} type="button" aria-pressed={mode===key} onClick={()=>{setMode(key);setFocus('')}}
        className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-slate-200 p-3 text-left text-sm hover:bg-violet-50 aria-pressed:border-violet-600 aria-pressed:bg-violet-50 sm:block">
        <strong className="block text-violet-950">{title}</strong><span className="block text-xs text-slate-600 sm:mt-1">{detail}</span>
      </button>)}
    </div>
    {fan&&<div className="mb-4 flex flex-wrap gap-1.5">
      {patterns.filter((p,i)=>more||i<4||p===pattern).map(p=><button key={p.name} type="button" aria-pressed={pattern===p} onClick={()=>{setTheme(p.name);setFocus('')}} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-medium aria-pressed:border-violet-400 aria-pressed:bg-violet-100">{p.name} <span className="font-mono">{p.wins}/{p.total}</span></button>)}
      {patterns.length>4&&<button type="button" className="px-2 py-2 text-xs font-semibold text-violet-800" onClick={()=>setMore(!more)}>{more?'Show fewer':'All values +'}</button>}
    </div>}
    {!fan&&cases.length>1&&<div className="mb-4 flex max-h-36 flex-wrap gap-2 overflow-auto">
      {cases.map(r=><button key={r.d.id} type="button" aria-pressed={r===row} className="rounded-lg border px-3 py-2 text-sm aria-pressed:border-violet-500 aria-pressed:bg-violet-100" onClick={()=>setFocus(r.d.id)}>{r.d.topic}{cases.some(other=>other!==r&&other.d.topic===r.d.topic)?' · '+r.labels[0]:''}</button>)}
    </div>}
    {row?<><div className="rounded-2xl bg-gradient-to-br from-[#211733] to-[#352552] p-3 text-white sm:p-6">
      <p className="text-base font-semibold leading-snug text-white sm:text-xl">
        {fan?<>You chose {pattern.name.toLowerCase()} in {pattern.wins} of {pattern.total} direct comparisons.</>:takeaway(row,mode==='conflicts')}
      </p>
      {fan?<Fan pattern={pattern} active={row} choose={setFocus}/>:<Pair row={row}/>}
      {row.choice!==null&&<ArrowLegend/>}
      {fan&&<p className="mt-2 text-xs leading-relaxed text-violet-100">Only choices with a preferred side count. Select a topic for details.</p>}
    </div>
    <Evidence row={row}/></>:<p className="rounded-xl bg-slate-50 p-4 text-sm">{mode==='patterns'?'No recurring value had two choices with a preferred side.':mode==='conflicts'?'No pair had independent evidence of support for both values.':'No paired answers showed opposite preferences.'}</p>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"><span>You picked a side in {decided} of {rows.length} scenarios.</span>
      {mode!=='all'&&<button type="button" className="py-2 font-semibold text-violet-800 underline" onClick={()=>{setMode('all');setFocus(row?.d.id??'')}}>Explore all {rows.length} trade-offs</button>}
    </div>
  </>
}
