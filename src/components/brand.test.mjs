import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the logo animation runs once per page load and respects reduced motion', () => {
  const css = read('./brand.css'), brand = read('./Brand.tsx')
  assert.doesNotMatch(css, /infinite/)
  const animated = [...css.matchAll(/^\.(brand-\w+) \{.*animation:/gm)].map(m => m[1])
  assert.equal(animated.length, 4)
  const stilled = css.slice(css.indexOf('prefers-reduced-motion'))
  for (const name of animated) {
    assert.match(brand, new RegExp(`\\b${name}\\b`), name)
    assert.match(stilled, new RegExp(`\\.${name}\\b`), name)
  }
  assert.match(brand, /useState\(!played\)/)
})

test('no page still uses the old bar logo colours', () => {
  for (const path of ['../app/icon.svg', '../app/social-preview/route.tsx', '../lib/sharing/card.tsx']) {
    assert.doesNotMatch(read(path), /#39e5db|#8896ff/i, path)
  }
})
