import {fetchResult} from '@/lib/d8/storage'
import {enabled,failure} from '@/lib/d8/server'
import {snapshot} from '@/lib/d8/genome'
import {renderGenome,renderStory} from '@/lib/d8/card'
import {isShareFormat} from '@/lib/sharing/model'
import {buildStory,pickMatches,storyCards,type StoryCard} from '@/app/d8/story'
export const dynamic='force-dynamic'
type Context={params:{sessionId:string;format:string}}
const missing=()=>new Response(null,{status:404})
async function draw({params}:Context,card:StoryCard,picks?:unknown,tension=0,chromosome=0){
  if(!enabled()||!isShareFormat(params.format)||params.format==='wide'&&card!=='genome')return missing()
  const r=await fetchResult(params.sessionId)
  if(!r)return missing()
  const g=snapshot(r.answers,r.edition), story=buildStory(r), matches=pickMatches(story.matches,picks)
  if(params.format==='wide')return renderGenome(g,'wide',matches)
  // "No label fits" is only for a result that was compared and matched nothing.
  if(card==='matches'&&!matches.length&&(story.matches.length||!story.compared))return missing()
  return renderStory(g,card,{matches,tension:story.tensions[tension],chromosome:story.chromosomes[chromosome]})??missing()
}
export function GET(_req:Request,context:Context){return draw(context,'genome')}
// What someone picked stays in the body, so their matches are never written into a request log.
export async function POST(req:Request,context:Context){
  if(req.headers.get('origin')!==new URL(req.url).origin)return failure('Cross-site request rejected',403)
  const body=await req.json().catch(()=>null)
  const at=(n:unknown)=>n===undefined||Number.isSafeInteger(n)&&(n as number)>=0
  if(!body||!storyCards.includes(body.card)||!Array.isArray(body.picks)||!at(body.tension)||!at(body.chromosome))return failure('Invalid card',400)
  return draw(context,body.card,body.picks,body.tension,body.chromosome)
}
