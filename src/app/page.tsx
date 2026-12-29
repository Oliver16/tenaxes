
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
        <div><small>01 / Political evaluation</small><p>See what you believe, what you choose when the costs become real, and which values win when your principles collide.</p></div>
      </div>
      <LiveProfile axes={axes}/>
      <div className="ex-baseline"><small>{totalQuestions} questions<br/>18 dimensions</small>{cta}<small>About 45 minutes<br/>No account needed</small></div>
    </section>
    <div id="try" className="ex-section ex-pair">
      <div className="ex-copy"><small>01 &nbsp; / &nbsp; The pressure test</small>
          <h2>One change.<br/><em>Same answer?</em></h2>
          <p>Try three illustrative decisions twice. This exercise is separate from your V3 results. Each time, one condition changes. Watch the bars record each choice and the line connect your scores.</p>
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
        <Link className="ex-start" href="/v3/results/sample">Explore the V3 sample &rarr;</Link>
      </div>
    </section>
    <section id="people" className="ex-section">
      <div className="ex-copy">
        <small>03 &nbsp; / &nbsp; People matches</small>
        <h2>Who in history <em>agrees with you?</em></h2>
        <p>See where the sample profile agrees and disagrees with figures across history. Open a name to explore the evidence.</p>
      </div>
      <Link className="people-link" href="/v3/results/sample?tab=people">Explore people matches &rarr;</Link>

    </section>
    <section className="ex-section ex-pair ex-end">
      <Timepiece/>
      <div className="ex-copy"><small>Before you begin</small><h2>Take your <em>time.</em></h2>
        <p>{totalQuestions} questions. About 45 minutes. Pause whenever you need to and resume in the same browser.</p>
        <details><summary>What if I’m unsure?</summary><p>Choose “Not sure” to leave the item unscored. A neutral answer counts toward your score.</p></details>
        <details><summary>Do I need an account?</summary><p>You can view results without submitting. Sign in before saving to access results on other devices.</p></details>
        <Link href="/survey" className="ex-start">Begin the evaluation <span>↗</span></Link>
      </div>
    </section>
    <footer><Link href="/"><Brand/></Link><Link href="/methodology">Methodology ↗</Link></footer>
  </main>
}
