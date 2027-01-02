import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { page, PUBLIC_PAGES, structuredData } from './seo.ts'
import { BANDS } from './d8/bands.ts'

const source = path => readFileSync(new URL(`../app${path === '/' ? '' : path}/page.tsx`, import.meta.url), 'utf8')

test('every public page has its own title, description and address for search engines', () => {
  const titles = new Set(), descriptions = new Set()
  for (const path of PUBLIC_PAGES) {
    const s = source(path).replaceAll('${BANDS}', BANDS).replaceAll('${profiles}', '83'), call = s.match(/export const metadata = page\('([^']+)',\s*['`]([^'`]+)['`],\s*(?:['`]([^'`]+)['`]|description)\)/)
    assert.ok(call, path)
    const [, at, title] = call, description = call[3] ?? s.match(/const description = ['`]([^'`]+)['`]/)[1]
    assert.equal(at, path)
    assert.ok(title.length <= 62 && title.includes('Polyaxis'), title)
    assert.ok(description.length >= 70 && description.length <= 165, `${path}: ${description.length}`)
    titles.add(title); descriptions.add(description)
  }
  assert.equal(titles.size, PUBLIC_PAGES.length); assert.equal(descriptions.size, PUBLIC_PAGES.length)
})

test('pages point at one address and structured data is valid JSON', () => {
  assert.equal(page('/sample', 'a', 'b').alternates.canonical, 'https://polyaxis.org/sample')
  assert.equal(JSON.parse(JSON.stringify(structuredData('x')))['@graph'].length, 3)
  assert.ok(existsSync(new URL('../app/apple-icon.tsx', import.meta.url)))
})
