import Wave, {type WaveProps} from './Wave'

export default function ProfileExplorer(props: WaveProps) {
  return <section className="rounded-2xl border border-white/10 bg-slate-950 p-4 text-white sm:p-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold tracking-tight">Answer by answer</h2>
    </div>
    {props.comparisons?.length?<p className="mb-4 text-sm text-slate-400">Compare your answers with historical estimates below. {props.session==='sample' && 'This preview includes unverified research drafts.'}</p>:null}
    <Wave {...props}/>
  </section>
}
