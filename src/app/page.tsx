import Timepiece from '@/components/Timepiece'
import LandingDemo from '@/components/LandingDemo'
import Wave from '@/components/results/Wave'
import { waveSamples } from '@/lib/results/wave'
import SignaturePreview from '@/components/SignaturePreview'
import { loadSampleResultAnalysis } from '@/lib/results/sample-result'
import Link from 'next/link'
import type { Metadata } from 'next'
import { FLAVOR_ARCHETYPES } from '@/lib/instrument'
import { getBankDistribution } from '@/components/QuestionDistribution'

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
  const sample = loadSampleResultAnalysis()
  const distribution = await getBankDistribution()
  const totalQuestions = distribution?.totals.total ?? 350
  const tradeoffScenarios = distribution?.totals.tradeoffScenarios ?? 48

  return (
    <main className="landing min-h-screen bg-slate-950 text-white">
      <section className="launch">
        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-6 py-12 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:py-16">
          <div>
            <p className="mb-7 flex items-center gap-3 font-mono text-xs uppercase tracking-widest text-cyan-200">
              <span className="h-px w-8 bg-cyan-300"/> Not your grandmother’s political compass test
            </p>
            <h1 className="font-black">Your politics,<br/><span>under pressure.</span></h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-slate-300">
              Polyaxis is a {totalQuestions}-question ideological stress test. It measures what you believe,
              what you choose when the costs become real, and which values win when your principles collide.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link href="/survey" className="rounded-lg bg-cyan-200 px-6 py-4 font-bold text-slate-950 transition hover:-translate-y-1 hover:bg-white">
                Take the hard one <span aria-hidden="true" className="ml-4">→</span>
              </Link>
              <Link href="/results/sample" className="font-semibold text-white underline decoration-slate-600 underline-offset-8 hover:decoration-cyan-200">Explore a sample profile</Link>
            </div>
            <p className="mt-7 text-sm leading-6 text-slate-400">About 45 minutes · Saves on this device · No account required</p>
          </div>
          <SignaturePreview axes={[...sample.coreAxes,...sample.facets]} />
        </div>
      </section>

      <div className="numbers">
        <div className="mx-auto grid max-w-7xl grid-cols-2 sm:grid-cols-4">
          {[[totalQuestions,'Questions'],[18,'Dimensions'],[tradeoffScenarios,'Forced tradeoffs'],[FLAVOR_ARCHETYPES.length,'Political archetypes']].map(([n,title])=>
            <div key={title}><b>{n}</b><span>{title}</span></div>)}
        </div>
      </div>
      <section className="chapter grid items-center gap-12 lg:grid-cols-[.9fr_1.1fr]">
        <div>
          <p className="kicker">01 &nbsp; / &nbsp; The pressure test</p>
          <h2>Most tests ask what you believe.<br/><em>Make those beliefs compete.</em></h2>
          <p className="lede">It’s easy to value both privacy and convenience. What happens when you have to give one up?</p>
          <p className="lede">Try three scenarios twice. Each time, one condition changes and your choices draw a waveform. The full evaluation compares your stated principles with the choices you make when money, risk and other people enter the picture.</p>
        </div>
        <LandingDemo/>
      </section>
      <section className="soundstage">
        <div className="chapter">
          <p className="kicker">02 &nbsp; / &nbsp; A sample profile</p>
          <div className="grid items-end gap-6 lg:grid-cols-2">
            <h2>Politics doesn’t fit<br/>on <em>two axes.</em></h2>
            <p className="lede">Eleven core dimensions describe the society you want. Seven more describe how you’d exercise power. Explore a fictional profile, then switch to ideals vs. choices to see where they diverge.</p>
          </div>
          <div className="my-10 rounded-2xl border border-cyan-100/15 bg-slate-950/80 p-4 sm:p-9">
            <Wave axes={[...sample.coreAxes,...sample.facets]} session="sample"
              samples={waveSamples(sample.questions,sample.responses)}
              ideals={sample.conceptualScores.map(({axis_id,score})=>({axis_id,score}))}
              choices={sample.appliedScores.map(({axis_id,score})=>({axis_id,score}))}/>
          </div>
          <div className="flex flex-wrap justify-between gap-5 font-semibold">
            <Link href="/results/sample" className="text-cyan-200 hover:underline">Explore the full sample →</Link>
            <Link href="/methodology#architecture" className="text-slate-300 hover:underline">How scoring works ↗</Link>
          </div>
        </div>
      </section>
      <section className="chapter grid items-center gap-10 lg:grid-cols-2">
        <Timepiece/>
        <div>
          <p className="kicker">03 &nbsp; / &nbsp; Before you start</p>
          <h2>This is no<br/><em>personality snack.</em></h2>
          <p className="lede">No four-quadrant shortcut. No ten-question horoscope. It takes time to separate a stable conviction from a reflex or one unusually strong opinion.</p>
          <div className="mt-8 divide-y divide-white/15 border-y border-white/15">
            {[
              ['Can I take a break?', 'Yes. Your order and answers stay on this device until you finish. Come back in the same browser to resume.'],
              ['What if I’m unsure?', 'Choose “Not sure” when you need more information. It reduces coverage. A neutral answer counts toward your score.'],
              ['Do I need an account?', 'You can complete the evaluation anonymously and decide whether to create an account afterward.']
            ].map(([title,copy])=><details key={title} className="group py-5">
              <summary className="flex cursor-pointer list-none justify-between font-semibold">{title}<span className="text-cyan-200 transition group-open:rotate-45">＋</span></summary>
              <p className="mt-3 leading-relaxed text-slate-300">{copy}</p>
            </details>)}
          </div>
        </div>
      </section>
      <section className="finale">
        <svg viewBox="0 0 1440 480" preserveAspectRatio="none" aria-hidden>
          {Array.from({length:56},(_,i)=><path key={i} d={`M-20 ${30+i*7} Q180 ${650-i*11} 420 ${370+i*3} T900 ${340+i*4} T1460 ${60+i*6}`} stroke={i<28?'#56efff':'#9777ff'} fill="none" opacity=".25"/>)}
        </svg>
        <div className="relative px-6">
          <h2>Think you know<br/><em>what you believe?</em></h2>
          <Link href="/survey" className="mt-10 inline-block rounded-lg bg-cyan-200 px-8 py-5 font-bold text-slate-950 transition hover:-translate-y-1 hover:bg-white">Begin the evaluation &nbsp; →</Link>
        </div>
      </section>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-6 py-9 text-sm text-slate-300">
        <Link href="/" className="mr-auto text-xl font-bold text-white">Polyaxis</Link>
        <Link href="/results/sample">Sample results</Link><Link href="/methodology">Methodology</Link>
      </footer>
    </main>
  )
}
