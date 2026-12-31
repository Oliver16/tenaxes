import type { MetadataRoute } from 'next'
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/', '/auth/', '/d8/g/', '/d8/results/'] }, sitemap: 'https://polyaxis.org/sitemap.xml' }
}
