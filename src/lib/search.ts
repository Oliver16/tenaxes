import type { Metadata } from 'next'

export const origin = 'https://polyaxis.org'
export const pages = {
  '/': ['Free Political Compass Test Across 18 Dimensions', 'Try six questions or take the full Polyaxis political ideology test. Compare your principles with real-world choices and explore your political values. No account required.'],
  '/political-compass': ['How to Read a Political Compass Test', 'Learn what the four political compass quadrants mean and see how people with similar coordinates can disagree on rights, markets and local control.'],
  '/political-personality-test': ['Political Personality Test: How Do You Make Decisions?', 'Explore your political style through three decisions about reform, expertise and power. See how Polyaxis compares your principles with your choices.'],
  '/political-ideologies': ['Which Political Ideology Fits My Views?', 'Compare political traditions by the positions they share, where they differ and what each comparison leaves open. Explore the sources behind Polyaxis.'],
  '/methodology': ['Political Ideology Test Methodology and Scoring', 'How Polyaxis scores 18 political dimensions, compares principles with decisions and interprets value tradeoffs. Read the evidence and limits.'],
} as const
export type PublicPath = keyof typeof pages
export function publicMetadata(path: PublicPath): Metadata {
  const [name, description] = pages[path]
  const title = name + ' | Polyaxis'
  const url = origin + path
  const image = origin + '/social'
  return {
    title, description, alternates: { canonical: url },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: { title, description, url, siteName: 'Polyaxis', type: 'website',
      images: [{ url: image, width: 1200, height: 630, alt: 'Polyaxis political compass test' }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}
