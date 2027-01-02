import {mock,test} from 'node:test'
import assert from 'node:assert/strict'

mock.module(new URL('../../../lib/d8/invites.ts',import.meta.url),{namedExports:{readInvite:async token=>token==='live'?{}:null,previewLabels:async()=>[]}})
mock.module(new URL('../../../lib/d8/card.tsx',import.meta.url),{namedExports:{renderGenome:()=>new Response('png',{headers:{
 'Content-Type':'image/png',
 'cache-control':'public, immutable, no-transform, max-age=31536000',
 'Cache-Control':'private, no-store, max-age=0',
}})}})
const {GET}=await import('../../d8/g/[token]/image/[format]/route.ts')

test('comparison images and unavailable invites both use a single non-cacheable policy',async()=>{
 for(const {token,format,status} of [{token:'live',format:'wide',status:200},{token:'revoked',format:'wide',status:404},{token:'live',format:'bogus',status:404}]){
  const response=await GET(new Request('https://polyaxis.org/image'),{params:{token,format}})
  assert.equal(response.status,status)
  assert.equal(response.headers.get('cache-control'),'private, no-store, max-age=0')
  assert.equal(response.headers.get('cdn-cache-control'),'no-store')
  assert.equal(response.headers.get('vercel-cdn-cache-control'),'no-store')
  if(status===200)assert.equal(response.headers.get('content-type'),'image/png')
 }
})
