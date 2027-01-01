import { page, structuredData } from '@/lib/seo'
import Landing from './d8/Landing'

const description = 'An in-depth political test that goes beyond the political compass. See where you stand on 412 beliefs, where your answers conflict and which ideologies fit.'

export const metadata = page('/', 'Political test: map 412 of your beliefs | Polyaxis', description)

export default function Page() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(description)) }} />
    <Landing />
  </>
}
