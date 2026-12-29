import {loadBank} from '@/lib/v3/bank-server'
import HomeComparison from '@/components/HomeComparison'
import ComparisonDetail from '@/components/results/ComparisonDetail'
import {rc3People,rc3PeopleGroups} from '@/lib/v3/rc3-people'
import Link from 'next/link'

import FloatingBegin from '@/components/FloatingBegin'
import Brand from '@/components/Brand'
import Timepiece from '@/components/Timepiece'
import LandingDemo from '@/components/LandingDemo'
import {rotation} from '@/lib/v3/home-rotation'
import {homeProfiles} from '@/lib/v3/home-profiles'
import answers from '@/lib/v3/rc3-example.json'
import {interpretRc3,type OrdinaryResponses} from '@/lib/v3/rc3-profile'

import LiveProfile from './designs/LiveProfile'

import {origin,publicMetadata} from '@/lib/search'
import {GuideLinks} from '@/components/SearchGuide'

import './designs/studio.css'

export const metadata = publicMetadata('/')
const site = {
  '@context':'https://schema.org', '@type':'WebSite',
  name:'Polyaxis', url:origin+'/', inLanguage:'en',
  description:metadata.description
}

export const dynamic='force-dynamic'

export default async function Home() {
  const totalQuestions=((await loadBank().catch(()=>null))?.items.length??314)+48
  const profile=interpretRc3(answers as OrdinaryResponses)
  const groups=rc3PeopleGroups(rc3People(answers as OrdinaryResponses))
  const demo=homeProfiles()
  const cta=<div className="ex-actions">
    <Link className="ex-start" href="/survey">Take the evaluation <span>&#8599;</span></Link>
    <a href="#try">Try six questions &darr;</a>
  </div>
  const trial=<div className="ex-deck"><LandingDemo/></div>
  return <main className="ex prism">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(site)}}/>
    <FloatingBegin/>
    <section className="ex-hero">
      <div className="ex-print">
        <h1>Your politics,<br/><em>under <span className="pressure-word"><span>pressure.</span></span></em></h1>
        <div><p>Take a free political compass test across 18 dimensions. See which values win when your principles collide.</p></div>
      </div>
      <LiveProfile axes={demo.axes} examples={rotation(demo)}/>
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
          <p>See how one sample respondent’s answers shift between general principles and decisions with real trade-offs.</p>
        </div>
        <HomeComparison answers={answers as OrdinaryResponses} profile={profile}/>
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
        <details><summary>What does the political compass test measure?</summary><p>Explore <Link className="underline" href="/political-compass#dimensions">18 political dimensions</Link> and see how your principles hold up in practical decisions. You can also compare specific views with <Link className="underline" href="/political-ideologies">political traditions</Link>.</p></details>
        <details><summary>What if I’m unsure?</summary><p>Choose “Not sure” to leave the item unscored. A neutral answer counts toward your score.</p></details>
        <details><summary>Do I need an account?</summary><p>You can view results without submitting. Sign in before saving to access results on other devices.</p></details>
        <Link href="/survey" className="ex-start">Begin the evaluation <span>↗</span></Link>
      </div>
    </section>
    <footer className="flex-wrap gap-5"><Link href="/"><Brand/></Link><GuideLinks current="/"/></footer>
  </main>
}
