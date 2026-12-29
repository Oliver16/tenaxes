import HomeComparison from '@/components/HomeComparison'
import ComparisonDetail from '@/components/results/ComparisonDetail'
import {rc3People,rc3PeopleGroups} from '@/lib/v3/rc3-people'
import Link from 'next/link'

import FloatingBegin from '@/components/FloatingBegin'
import Brand from '@/components/Brand'
import Timepiece from '@/components/Timepiece'
import LandingDemo from '@/components/LandingDemo'
import {AXES} from '@/lib/instrument'
import answers from '@/lib/v3/rc3-example.json'
import {interpretRc3,rc3DimensionSummary,type OrdinaryResponses} from '@/lib/v3/rc3-profile'

import LiveProfile from './designs/LiveProfile'

import type { Metadata } from 'next'

import './designs/studio.css'

export const metadata: Metadata = {
  title: 'Polyaxis — Your Politics, Under Pressure',
  description: 'A rigorous ideological stress test across 18 dimensions, built to reveal what you believe, what you choose, and which values win when they collide.',
  openGraph: {
    title: 'Polyaxis — Your Politics, Under Pressure',
    description: 'Not your grandmother’s political compass test. Measure your principles, choices, value tensions, and political archetypes.',
    type: 'website',
  },
}

export const revalidate = 3600

export default async function Home() {
  const totalQuestions=362
  const profile=interpretRc3(answers as OrdinaryResponses)
  const rows=profile.commitments.flatMap(({name,negative,positive,conceptual,applied,gap})=>
    gap===null||conceptual===null||applied===null?[]:[{name,negative,positive,conceptual,applied}])
  const groups=rc3PeopleGroups(rc3People(answers as OrdinaryResponses))
  const axes=Object.values(AXES).map(axis=>({...axis,axis_id:axis.id,score:rc3DimensionSummary(axis.id,answers as OrdinaryResponses,profile).score??0}))
  const cta=<div className="ex-actions">
    <Link className="ex-start" href="/survey">Take the evaluation <span>&#8599;</span></Link>
    <a href="#try">Try six questions &darr;</a>
  </div>
  const trial=<div className="ex-deck"><LandingDemo/></div>
  return <main className="ex prism">
    <FloatingBegin/>
    <section className="ex-hero">
      <div className="ex-print">
        <h1>Your politics,<br/><em>under <span className="pressure-word"><span>pressure.</span></span></em></h1>
        <div><p>See what you believe, what you choose when the costs become real, and which values win when your principles collide.</p></div>
      </div>
      <LiveProfile axes={axes}/>
      <div className="ex-baseline"><small>{totalQuestions} questions<br/>18 dimensions</small>{cta}<small>About 45 minutes<br/>No account needed</small></div>
    </section>
    <div id="try" className="ex-section ex-pair">
      <div className="ex-copy"><small>01 &nbsp; / &nbsp; The pressure test</small>
          <h2>One change.<br/><em>Same answer?</em></h2>
          <p>Try three decisions twice. One condition changes each time. These practice answers won’t affect your results.</p>
        </div>
        {trial}
    </div>
    <section className="ex-stage">
      <div className="ex-section">
        <div className="ex-copy">
          <small>02 &nbsp; / &nbsp; Sample results</small>
          <h2>Do your choices <em>match your principles?</em></h2>
          <p>Compare your stated principles with how you actually decide when you have to give something up.</p>
        </div>
        <HomeComparison rows={rows}/>
        <Link className="ex-start" href="/reports/sample?tab=practice">Explore the sample comparison &rarr;</Link>
      </div>
    </section>
    <section id="people" className="ex-section">
      <div className="ex-copy">
        <small>03 &nbsp; / &nbsp; People matches</small>
        <h2>Who in history <em>agrees with you?</em></h2>
        <p>See where the sample profile agrees and disagrees with figures across history. Open a name to explore the evidence.</p>
      </div>
      <div className="people-ranking mb-8">
        <p>Historical positions are provisional estimates from public records. Each list ranks figures by the number of answers on the same or opposite side. The questions vary by person.</p>
        <div className="rank-columns">
          {(['shared','opposing'] as const).map(kind=><div key={kind}>
            <h3>{kind==='shared'?'Shared views':'Opposing views'}</h3>
            {groups[kind].map((person,index)=>{
              const opposing=kind==='opposing'
              const count=opposing?person.opposed:person.same
              return <details key={person.name} className="rank-row">
                <summary>
                  <span className="rank-name"><span>0{index+1}</span><strong>{person.name}</strong><b>{count}/{person.pairs.length}</b></span>
                  <span className="rank-scale"><i style={{width:100*count/person.pairs.length+'%'}}/></span>
                  <span className="rank-meta">{opposing?'Opposite sides':'Same side'} on {count} of {person.pairs.length} questions <b>Evidence +</b></span>
                </summary>
                <p>{person.context} · {person.era} · {person.sources} sources</p>
                <ComparisonDetail name={person.name} opposing={opposing} pairs={opposing?person.pairs.filter(q=>q.user*q.estimate<0):person.pairs} sources={person.evidence}/>
              </details>
            })}
            {!groups[kind].length&&<p>No qualifying comparisons.</p>}
          </div>)}
        </div>
      </div>
      <Link className="people-link" href="/reports/sample?tab=people">Explore people matches &rarr;</Link>

    </section>
    <section className="ex-section ex-pair ex-end">
      <Timepiece/>
      <div className="ex-copy"><small>Before you begin</small><h2>Take your <em>time.</em></h2>
        <p>This isn’t your grandmother’s political compass test. It takes about 45 minutes. You might’ve spent that long on Reels before breakfast.</p>
        <p>Give these {totalQuestions} questions your full attention. A single detail can change your answer. Take a break when you need one. You can pick up where you left off in the same browser.</p>
        <details><summary>What if I’m unsure?</summary><p>Choose “Not sure” to leave the item unscored. A neutral answer counts toward your score.</p></details>
        <details><summary>Do I need an account?</summary><p>You can view results without submitting. Sign in before saving to access results on other devices.</p></details>
        <Link href="/survey" className="ex-start">Begin the evaluation <span>↗</span></Link>
      </div>
    </section>
    <footer><Link href="/"><Brand/></Link><Link href="/methodology">Methodology ↗</Link></footer>
  </main>
}
