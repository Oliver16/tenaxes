import {cache} from 'react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import {readInvite,readLabels} from '@/lib/d8/invites'
import {groupsOf} from '@/lib/d8/genome'
import {Accept} from '../../ShareGenome'

const get=cache(readInvite)
type Props={params:{token:string};searchParams:{m?:string|string[]}}
// A post's link also names the matches its owner chose. An unsigned or altered list is ignored.
const chosen=(token:string,version:string,m:Props['searchParams']['m'])=>{
  const labels=readLabels(token,version,m)
  return {labels:labels??[],query:labels?'?m='+encodeURIComponent(String(m)):''}
}
export const dynamic='force-dynamic'
export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
  const genome=await get(params.token)
  if(!genome)return {title:'Comparison link unavailable | Polyaxis',referrer:'no-referrer',robots:{index:false,follow:false}}
  const origin=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:process.env.NEXT_PUBLIC_SITE_URL||'https://polyaxis.org'
  const url=new URL('/d8/g/'+params.token,origin).href
  const {labels,query}=chosen(params.token,genome.version,searchParams.m)
  const title=labels.length?'My political genome | Polyaxis':'Compare our political genomes | Polyaxis'
  const description=labels.length?'Map your own beliefs and see where we agree.':'See where we agree and where our answers differ.'
  const image=url+'/image/wide'+query
  const alt=labels.length?'A political genome. Matches include '+labels.map(l=>l.name).join(', ')+'.':'A political genome'
  return {title,description,referrer:'no-referrer',robots:{index:false,follow:false},
    openGraph:{title,description,url:url+query,images:[{url:image,width:1200,height:630,alt}]},
    twitter:{card:'summary_large_image',title,description,images:[{url:image,alt}]}}
}
export default async function Page({params,searchParams}:Props){
  const genome=await get(params.token)
  if(!genome)notFound()
  const {labels,query}=chosen(params.token,genome.version,searchParams.m)
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-3xl font-semibold my-6">Compare your political genomes</h1>
    <p>Your friend shared their political positions. Only you can see your comparison. Your answers stay private.</p>
    <div className="my-5 overflow-hidden rounded-xl" style={{aspectRatio:'1200/630',background:'url(/d8/g/'+params.token+'/image/wide'+query+') center / cover'}} role="img" aria-label={"Your friend's genome across "+groupsOf(genome.version).length+' subjects'+(labels.length?'. Matches they chose to show: '+labels.map(l=>l.name).join(', '):'')}/>
    <Accept token={params.token}/>
  </main>
}
