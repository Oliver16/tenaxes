import type { MetadataRoute } from 'next'
const closed = ['/api/', '/admin/', '/auth/', '/d8/results/']
export default function robots(): MetadataRoute.Robots {
  return { rules: [
    { userAgent: '*', allow: '/', disallow: [...closed, '/d8/g/', '/d8/r/'] },
    // These fetch a link only to draw its preview. Without this, a posted comparison link shows no image.
    // The pages still answer noindex, so search engines keep them out.
    { userAgent: ['facebookexternalhit', 'Facebot', 'Twitterbot'], allow: ['/', '/d8/g/', '/d8/r/'], disallow: closed },
  ], sitemap: 'https://polyaxis.org/sitemap.xml' }
}
