'use client'

import {useState} from 'react'

const positions=[
  {name:'Immanuel Kant',side:1,description:'Kant considered execution the only proportionate punishment for murder.',url:'https://www.scu.edu/ethics/focus-areas/more-focus-areas/resources/capital-punishment-our-duty-or-our-doom/'},
  {name:'Cesare Beccaria',side:-1,description:'Beccaria argued against the death penalty in a well-governed society, questioning its necessity and usefulness.',url:'https://www.cambridge.org/core/books/abs/beccaria-on-crimes-and-punishments-and-other-writings/death-penalty/3D3EA1A3FBEA54528491AD1A4B96AE8A'}
]
export default function PeopleMatch({answer,profile=false}:{answer?:number|null,profile?:boolean}){
  const [choice,choose]=useState<number|null>(typeof answer==='number'?Math.sign(answer):null)
  return <div className="people-card">
    <small>Justice style &nbsp; / &nbsp; One issue</small>
    <h3>The death penalty should remain available for exceptionally aggravated murder.</h3>
    {profile?<p>{choice===null?'No scored answer':choice===0?'Your answer was neutral':choice>0?'You agreed':'You disagreed'}</p>:
      <div className="people-options">{['Disagree','Neutral','Agree'].map((label,i)=>
        <button key={label} aria-pressed={choice===i-1} onClick={()=>choose(i-1)}>{label}</button>)}</div>}
    <div aria-live="polite">{positions.map(p=><div key={p.name} className="people-row">
      <div><strong>{p.name}</strong><span>{choice===p.side?'Same side':choice===-p.side?'Opposite side':p.side>0?'For':'Against'}</span></div>
      <p>{p.description} <a href={p.url} target="_blank" rel="noreferrer">Source &#8599;</a></p>
    </div>)}</div>
  </div>
}
