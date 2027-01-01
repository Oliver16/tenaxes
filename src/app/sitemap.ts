import type { MetadataRoute } from 'next'
import { PUBLIC_PAGES, SITE } from '@/lib/seo'
import slugs from '@/lib/label-slugs.json'
export default function sitemap(): MetadataRoute.Sitemap {
  return [...PUBLIC_PAGES, ...Object.values(slugs).map(slug => '/labels/' + slug)].map(path => ({ url: SITE + path }))
}
