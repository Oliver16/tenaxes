import type { MetadataRoute } from 'next'
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/sample', '/methodology', '/privacy', '/terms', '/contact'].map(path => ({url:'https://polyaxis.org'+path}))
}
