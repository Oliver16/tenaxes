import { page, structuredData } from '@/lib/seo'
import { BANDS } from '@/lib/d8/bands'
import Landing from './d8/Landing'
import { currentLanding } from './d8/landing-edition'

const description = `An in-depth political test that goes beyond the political compass. See where you stand on ${BANDS} beliefs, where your answers conflict and which ideologies fit.`

export const metadata = page('/', `Political test: map ${BANDS} of your beliefs | Polyaxis`, description)

export default function Page() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(description)) }} />
    <Landing {...currentLanding()} />
  </>
}
