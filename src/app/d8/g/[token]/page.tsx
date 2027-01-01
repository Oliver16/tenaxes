import {cache} from 'react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import {readInvite} from '@/lib/d8/invites'
import {groupsOf} from '@/lib/d8/genome'
import {Accept} from '../../ShareGenome'

const get=cache(readInvite)
type Props={params:{token:string}}
export const dynamic='force-dynamic'
export async function generateMetadata({params}:Props):Promise<Metadata>{
  if(!await get(params.token))return {title:'Comparison link unavailable | Polyaxis',referrer:'no-referrer',robots:{index:false,follow:false}}
  const origin=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:process.env.NEXT_PUBLIC_SITE_URL||'https://polyaxis.org'
  const url=new URL('/d8/g/'+params.token,origin).href
  const title='Compare our political genomes | Polyaxis'
  const description='See where we agree and where our answers differ.'
  const image=url+'/image/wide'
  return {title,description,referrer:'no-referrer',robots:{index:false,follow:false},
    openGraph:{title,description,url,images:[{url:image,width:1200,height:630}]},
    twitter:{card:'summary_large_image',title,description,images:[image]}}
}
export default async function Page({params}:Props){
  const genome=await get(params.token)
  if(!genome)notFound()
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-3xl font-semibold my-6">Compare your political genomes</h1>
    <p>Your friend shared their political positions. Only you can see your comparison. Your answers stay private.</p>
    <div className="my-5 overflow-hidden rounded-xl" style={{aspectRatio:'1200/630',background:'url(/d8/g/'+params.token+'/image/wide) center / cover'}} role="img" aria-label={"Your friend's genome across "+groupsOf(genome.version).length+' subjects'}/>
    <Accept token={params.token}/>
  </main>
}
