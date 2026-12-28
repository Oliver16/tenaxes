import { calculateAxisScoresFromLinks } from '../scorer'
import type { ResultAnalysis } from '../results/load-result-analysis'
import type { Rating, Refinement } from './types'

export function rescore(result: Pick<ResultAnalysis,'responses'|'questions'|'axes'>, ratings: Rating[]): Refinement {
  const axes = Object.fromEntries(result.axes.map(a => [a.id,a]))
  const revised = {...result.responses}
  for (const {id,value} of ratings) {
    if (!Object.hasOwn(result.responses,id) || !Number.isInteger(value) || Math.abs(value)>2) {
      throw new Error('Invalid rating')
    }
    revised[id] = value
  }
  const score = (answers:typeof revised) => calculateAxisScoresFromLinks(answers,result.questions,axes).axisScores
  const original = new Map(score(result.responses).map(a => [a.axis_id,a.score]))
  return {
    ratings,
    axes: score(revised).filter(a => original.get(a.axis_id) !== a.score).map(a => ({
      id:a.axis_id, name:a.name, before:original.get(a.axis_id) ?? null, after:a.score
    }))
  }
}
