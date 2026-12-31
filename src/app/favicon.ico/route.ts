import {readFile} from 'node:fs/promises'
export const dynamic = 'force-static'
export async function GET(){
  return new Response(await readFile('src/app/icon.svg','utf8'), {headers:{'Content-Type':'image/svg+xml','Cache-Control':'public,max-age=86400'}})
}
