import type {ReactNode} from 'react'

export default function InfoPage({title,children}:{title:string,children:ReactNode}) {
  return <main className="paper min-h-[75vh] px-5 py-12 sm:py-20">
    <article className="mx-auto max-w-2xl space-y-5 text-[17px] leading-relaxed text-slate-800 [&_a]:text-violet-800 [&_a]:underline [&_h2]:pt-5 [&_h2]:text-2xl [&_h2]:text-slate-950">
      <p className="text-sm font-bold uppercase tracking-widest text-violet-800">Polyaxis</p>
      <h1 className="pb-4">{title}</h1>
      {children}
    </article>
  </main>
}
