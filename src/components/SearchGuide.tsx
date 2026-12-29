import Link from 'next/link'
import { origin, pages, type PublicPath } from '@/lib/search'

const guides = [
  ['/political-compass','Political compass guide'],
  ['/political-personality-test','Political personality test'],
  ['/political-ideologies','Political ideologies'],
  ['/methodology','Methodology'],
] as const

export function GuideLinks({current}: {current:PublicPath}) {
  return <nav aria-label="Explore Polyaxis" className="flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold">
    {guides.map(([path,label])=>path!==current && <Link key={path} className="inline-flex min-h-11 items-center hover:underline" href={path}>{label}</Link>)}
  </nav>
}

export default function SearchGuide({path,title,intro,children}: {
  path: PublicPath, title:string, intro:string, children: React.ReactNode
}) {
  const crumbs = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Polyaxis',item:origin+'/'},
    {'@type':'ListItem',position:2,name:pages[path][0],item:origin+path}
  ]}
  return <main className="paper min-h-screen px-5 py-12 sm:py-20">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(crumbs).replace(/</g,'\\u003c')}}/>
    <article className="mx-auto max-w-3xl space-y-8 text-lg leading-relaxed [&_h2]:text-3xl [&_h2]:mb-4 [&_p+p]:mt-4">
      <Link className="text-sm font-semibold text-violet-800" href="/">← Polyaxis</Link>
      <h1>{title}</h1>
      <p className="text-xl sm:text-2xl">{intro}</p>
      <div className="flex flex-wrap items-center gap-5">
        <Link className="rounded-full bg-violet-800 px-6 py-3 font-semibold text-white" href="/survey">Take the free test ↗</Link>
        <Link className="underline underline-offset-4" href="/#try">Try six questions</Link>
      </div>
      {children}
      <div className="border-t border-black/20 pt-6">
        <Link href="/reports/sample" className="font-semibold text-violet-800">Explore a sample report →</Link>
        <div className="mt-6"><GuideLinks current={path}/></div>
      </div>
    </article>
  </main>
}
