import {answersBySlot} from '@/lib/history/ranking'
import {notFound} from 'next/navigation'
import {loadResultAnalysis} from '@/lib/results/load-result-analysis'
import {HistoricalMatches} from '@/components/results/HistoricalMatches'

export default async function PeoplePage({params}:{params:{sessionId:string}}){
  const analysis=await loadResultAnalysis(params.sessionId)
  if(!analysis)notFound()
  if(analysis.bankVersion!=='v2.2')return <section><h2>People matches</h2><p>This evaluation uses an older set of questions. People matches need the v2.2 questions to compare the same answers.</p></section>
  return <HistoricalMatches responses={answersBySlot(analysis.questions,analysis.responses)} version={analysis.bankVersion}/>
}
