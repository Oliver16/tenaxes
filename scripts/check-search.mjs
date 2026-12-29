// Run against a production build with node scripts/check-search.mjs http://localhost:3000
import assert from 'node:assert/strict'

const target = new URL(process.argv[2] || 'http://localhost:3000')
const origin = 'https://polyaxis.org'
async function get(path) {
  const r = await fetch(new URL(path, target), {redirect:'manual'})
  assert.equal(r.status, 200, path+' returned '+r.status)
  return r
}
const robots = await (await get('/robots.txt')).text()
assert.ok(robots.includes('Sitemap: '+origin+'/sitemap.xml'))
const xml = await (await get('/sitemap.xml')).text()
const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m=>m[1])
const paths = ['/','/methodology','/political-compass','/political-ideologies','/political-personality-test']
assert.deepEqual(urls.sort(), paths.map(p=>origin+p).sort())
const titles = new Set()
for(const path of paths) {
  const r = await get(path)
  assert.doesNotMatch(r.headers.get('x-robots-tag') || '', /noindex/)
  const html = await r.text()
  const head = html.split('</head>')[0]
  assert.ok(head.includes('rel="canonical" href="'+origin+path+'"'),path)
  assert.match(head,/name="robots" content="index, follow/)
  assert.match(head,/name="description" content="[^"]+"/)
  assert.match(head,/property="og:image" content="https:\/\/polyaxis.org\/social"/)
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1,path)
  const title = head.match(/<title>(.*?)<\/title>/)?.[1]
  assert.ok(title && !titles.has(title),path)
  titles.add(title)
  if(path==='/') for(const dest of paths.slice(1)) assert.ok(html.includes('href="'+dest+'"'),dest)
  if(path!=='/methodology') {
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] || 'null')
    assert.equal(schema?.['@type'],path==='/'?'WebSite':'BreadcrumbList')
  }
  console.log(path, title)
}
for(const path of ['/admin','/survey','/reports/sample','/archetypes/profile_classical_liberal','/methodology?version=2']) {
  const r = await get(path)
  const head = (await r.text()).split('</head>')[0]
  assert.match(head,/name="robots" content="noindex/,path)
  assert.doesNotMatch(head,/rel="canonical"/)
  if(!path.includes('?')) assert.match(r.headers.get('x-robots-tag')||'',/noindex/,path)
}
const image = await get('/social')
assert.match(image.headers.get('content-type'),/image\/png/)
const png = Buffer.from(await image.arrayBuffer())
assert.equal(png.readUInt32BE(16),1200)
assert.equal(png.readUInt32BE(20),630)
console.log('Search checks passed')
