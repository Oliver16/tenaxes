import Link from 'next/link'
import SampleGenome from './SampleGenome'
export const metadata = {
  title:'Sample political profile | Polyaxis',
  description:'Explore a fictional respondent’s 412 political positions and compare them with 82 profiles.',
  alternates:{canonical:'/sample'},
}
export default function Sample(){
  return <main className="d8g">
    <section className="wrap py-5">
      <h1>Sample profile</h1>
      <p>This example uses fictional answers to show how a result works. Exploring it won’t change your survey or save a result.</p>
      <Link className="inline-block mt-3 underline" href="/d8/survey">Start your survey</Link>
    </section>
    <SampleGenome/>
  </main>
}
