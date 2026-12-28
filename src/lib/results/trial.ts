import { calculateAxisScoresFromLinks } from '../scorer'

export const cases = [
  {axis:'C3', title:'Privacy', pole:'Civil liberties', questions:[
    'I would keep my face scan private even if that meant waiting in a long stadium entry line.',
    'I would still choose the longer line if the stadium had to erase my scan immediately after entry.'
  ]},
  {axis:'C1', title:'Delivery fees', pole:'Market pricing', questions:[
    'My city should let delivery apps set their own fees if a price cap would drive two of the three apps away.',
    'My city should let apps set their own fees even if all three would stay under a price cap.'
  ]},
  {axis:'C4', title:'Water', pole:'Local control', questions:[
    'A town should be free to keep its private water provider even if the national government wants public ownership.',
    'The town should keep that choice even if its provider charges twice the regional average.'
  ]}
]

const axes = Object.fromEntries(cases.map(c=>[c.axis,{id:c.axis,name:c.title}]))
const questions = cases.flatMap((c,i)=>c.questions.map((_,j)=>({
  id:i*2+j, axis_id:c.axis, key:1, weight:1, question_axis_links:[]
})))

export function trialScores(answers:(number|null)[]) {
  const responses=Object.fromEntries(answers.entries())
  const {axisScores}=calculateAxisScoresFromLinks(responses,questions,axes)
  return cases.map(({axis})=>axisScores.find(s=>s.axis_id===axis)?.score??null)
}
