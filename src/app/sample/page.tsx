import { page } from '@/lib/seo'
import { BANDS } from '@/lib/d8/bands'
import { catalogFor } from '@/lib/d8/catalogs'
import { newest } from '@/lib/d8/editions'
import Link from 'next/link'
import SampleGenome from './SampleGenome'
import './sample.css'
const profiles = Object.keys(catalogFor(newest).names).length
export const metadata = page('/sample', 'Sample political test results | Polyaxis', `Explore a full set of example results: ${BANDS} political positions, the answers that conflict, and how they compare with ${profiles} ideologies and traditions.`)
export default function Sample(){
  return <main className="d8g">
    <div className="wrap d8g-head">
      <div className="d8g-title">
        <div>
          <p className="k">Sample profile</p>
          <h1>A sample belief genome</h1>
          <p className="sample-note">These answers belong to a fictional person. Explore them freely: nothing here changes your own survey or saves a result.</p>
        </div>
        <Link className="sample-start" href="/d8/survey">Start the survey</Link>
      </div>
    </div>
    <SampleGenome/>
  </main>
}
