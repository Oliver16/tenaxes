import catalog from './rc3-catalog.json'
import type {Rc3Pattern} from './rc3-profile'

export const rc3CandidatePatterns:Rc3Pattern[]=catalog.map(p=>({
  ...p,status:'candidate',terms:p.terms.map(t=>({...t,direction:t.direction===1?1:-1}))
}))
