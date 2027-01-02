import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {buildStory,cardsFor,defaultPicks,pickMatches,MAX_PICKS} from './story.ts'
import {readingsFor} from './readings.ts'
import {buildGenome} from './genome-model.ts'
import {questionsForEdition} from '../../lib/d8/survey-questions.ts'
import {catalogFor} from '../../lib/d8/catalogs.ts'

const example=JSON.parse(fs.readFileSync(new URL('../sample/example-cases-3.json',import.meta.url)))
const older=JSON.parse(fs.readFileSync(new URL('../sample/example.json',import.meta.url)))
const story=buildStory(example)

test('only full and qualified matches reach a card, each with the bands it was read from',()=>{
  assert(story.matches.length>MAX_PICKS)
  for(const m of story.matches){
    assert(['full','qualified'].includes(m.grade))
    assert(m.bands.length,m.name)
    assert(!/\([A-Z]{2}\)$/.test(m.name))
    assert.notEqual(m.kind,'Specific finding')
  }
})
test('the first picks are political, varied and no more than fit',()=>{
  const picks=pickMatches(story.matches,undefined)
  assert.equal(picks.length,MAX_PICKS)
  assert(new Set(picks.map(m=>m.kind)).size>=3)
  assert(picks.every(m=>!['Issue stance','Personal belief'].includes(m.kind)))
  const stances=story.matches.filter(m=>['Issue stance','Personal belief'].includes(m.kind))
  assert(defaultPicks(stances).every(id=>stances.find(m=>m.id===id).kind==='Issue stance'))
  assert.deepEqual(defaultPicks([]),[])
})
test('a pick this result does not match never reaches a card',()=>{
  const other=Object.keys(catalogFor('cases-3').names).find(id=>!story.matches.some(m=>m.id===id))
  assert.deepEqual(pickMatches(story.matches,[other,'nonsense',story.matches[3].id]).map(m=>m.id),[story.matches[3].id])
  assert.equal(pickMatches(story.matches,story.matches.map(m=>m.id)).length,MAX_PICKS)
  assert.deepEqual(pickMatches(story.matches,[]),[])
})
test('tension cards hold whole questions and the chromosome cards count far-end answers',()=>{
  for(const {left,right} of story.tensions)for(const s of [left,right])assert(s.answer&&s.question&&!s.question.includes('**')&&!s.question.includes('…'))
  for(const c of story.chromosomes){
    assert(c.ends.length>=3&&c.ends.length<=c.of)
    assert(c.ends.every(([,belief,answer])=>belief&&answer))
  }
})
test('no slide is made from religion or personal beliefs, in any edition',()=>{
  for(const [person,edition] of [[example,'cases-3'],[older,undefined]]){
    const set=readingsFor(edition), kept=set.chromosomes.filter(c=>['Ethics and religion','Beyond politics'].includes(c.name))
    assert(kept.length>0)
    const slots=new Set(kept.flatMap(c=>c.regions.flatMap(r=>r.bands)))
    const {D}=buildGenome(person.answers,person.scores,undefined,edition), made=buildStory({...person,edition})
    assert(made.chromosomes.every(c=>!kept.some(k=>k.name===c.name)))
    const open=D.rv['01'].filter(t=>!slots.has(t.left.band)&&!slots.has(t.right.band))
    assert.equal(made.tensions.length,open.length)
  }
})
test('a card with nothing on it is not offered, and "no label fits" needs a real comparison',()=>{
  assert.deepEqual(cardsFor(story,5),['genome','matches','tension','chromosome'])
  assert(!cardsFor(story,0).includes('matches'))
  const none={matches:[],compared:true,tensions:[],chromosomes:[]}
  assert.deepEqual(cardsFor(none,0),['genome','matches'])
  assert.deepEqual(cardsFor({...none,compared:false},0),['genome'])
  const blank=buildStory({answers:{},scores:{},edition:'cases-3'})
  assert.deepEqual(cardsFor(blank,0),['genome'])
})
test('a card quotes the questions of the edition that was answered',()=>{
  const bank=questionsForEdition('cases-1'), plain=text=>text.replaceAll('**','').replace(/\s+/g,' ').trim()
  const {D}=buildGenome(older.answers,older.scores,bank,'cases-1'), made=buildStory({...older,edition:'cases-1'})
  const own=new Set(D.rv['01'].flatMap(t=>[plain(t.left.question),plain(t.right.question)]))
  assert(made.tensions.length>0)
  for(const t of made.tensions)for(const s of [t.left,t.right])assert(own.has(s.question),s.question)
})
test('a result from an earlier edition still has a story',()=>{
  const earlier=buildStory(older)
  assert(cardsFor(earlier,defaultPicks(earlier.matches).length).includes('genome'))
})
