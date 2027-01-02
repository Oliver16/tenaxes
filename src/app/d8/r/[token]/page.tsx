import {cache} from 'react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import {openLink} from '@/lib/d8/links'
import {previewLabels} from '@/lib/d8/invites'
import {whose} from '@/lib/d8/link-model'
import {comparisonVersion} from '../../genome-model'
import {Accept} from '../../ShareGenome'
import PublicGenome from './PublicGenome'

const open=cache(async(token:string)=>{
  const link=await openLink(token)
  return link?.kind==='results'?link:null
})
type Props={params:{token:string};searchParams:{m?:string|string[]}}
export const dynamic='force-dynamic'
export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
  const quiet={referrer:'no-referrer' as const,robots:{index:false,follow:false}}
  const link=await open(params.token)
  if(!link)return {title:'Results unavailable | Polyaxis',...quiet}
  const origin=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:process.env.NEXT_PUBLIC_SITE_URL||'https://polyaxis.org'
  const query=typeof searchParams.m==='string'?'?m='+encodeURIComponent(searchParams.m):''
  const url=new URL('/d8/r/'+params.token,origin).href
  const labels=await previewLabels(params.token,comparisonVersion(link.edition),searchParams.m)
  const title=(whose(link.name,'political genome')??'A political genome')+' | Polyaxis'
  const description='See the full results, then map your own beliefs and compare.'
  const image={url:new URL('/d8/g/'+params.token+'/image/wide'+query,origin).href,width:1200,height:630,
    alt:'A political genome.'+(labels.length?' Matches include '+labels.map(l=>l.name).join(', ')+'.':'')}
  return {title,description,...quiet,
    openGraph:{title,description,url:url+query,images:[image]},
    twitter:{card:'summary_large_image',title,description,images:[{url:image.url,alt:image.alt}]}}
}
export default async function Page({params}:Props){
  const link=await open(params.token)
  if(!link)notFound()
  const who=link.name??'the person who shared it'
  return <main className="d8g">
    <div className="wrap d8g-head">
      <p className="k">Shared results</p>
      <h1>{whose(link.name,'belief genome')??'A shared belief genome'}</h1>
      <p className="note d8g-shared">This is a read-only copy. Where it says “you” or “your”, it means {who}.</p>
      <Accept token={params.token}/>
    </div>
    <PublicGenome token={params.token}/>
  </main>
}
