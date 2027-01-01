import type { Metadata } from 'next'

export const SITE = 'https://polyaxis.org'
const IMAGE = { url: '/social-preview', width: 1200, height: 630, alt: 'Polyaxis: map your political beliefs' }

/** What a public page tells search engines and link previews. Each page names itself and its own address, so copies of the
 *  site on other addresses, and links with tracking added, all count toward the one on polyaxis.org. */
export function page(path: string, title: string, description: string): Metadata {
  return {
    title, description, alternates: { canonical: SITE + path },
    openGraph: { title, description, url: SITE + path, type: 'website', siteName: 'Polyaxis', locale: 'en_US', images: [IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [IMAGE] },
  }
}
/** Pages worth finding in a search. Everything else is personal or an old address. */
export const PUBLIC_PAGES = ['/', '/sample', '/labels', '/methodology', '/privacy', '/terms', '/contact']

/** The same facts in the form search engines read directly. */
export const structuredData = (description: string) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': SITE + '/#org', name: 'Polyaxis', url: SITE + '/', logo: SITE + '/apple-icon', email: 'help@polyaxis.org' },
    { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Polyaxis', url: SITE + '/', inLanguage: 'en-US', publisher: { '@id': SITE + '/#org' } },
    { '@type': 'WebApplication', name: 'Polyaxis political test', url: SITE + '/', description, applicationCategory: 'EducationalApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', inLanguage: 'en-US', image: SITE + '/social-preview', publisher: { '@id': SITE + '/#org' } },
  ],
})
