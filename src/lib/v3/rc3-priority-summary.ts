import {original} from './bank'
import {rc3ConflictOrder, type PriorityAnswer} from './rc3-profile'

type Group = ReturnType<typeof rc3ConflictOrder>[number]

// Short display names in bank order. The expanded view retains the original prompts.
const labels: Record<string, [string, string]> = {
  D1: ['Equal pupil funding', 'District revenue control'],
  D2: ['Owner-set rents', 'National rent rules'],
  D3: ['Short-term rental rights', 'Local rental rules'],
  D4: ['More aid for poorer families', 'Uniform national payments'],
  D5: ['Protest at the requested time', 'The scheduled ceremony'],
  D6: ['Public safety', 'An inclusive festival'],
  D7: ['Private club autonomy', 'Equal admission by sex'],
  D8: ['A safer route', 'The traditional route'],
  D9: ['Refuge by need', 'A national veto'],
  D10: ['Fuel for citizens first', 'Treaty-based fuel sharing'],
  D11: ['Equal access to work', 'Regional hiring preferences'],
  D12: ['Rescuing citizens first', 'National rescue command'],
  D13: ['Fish habitat', 'The dam referendum'],
  D14: ['Immediate water supplies', 'Constitutional review'],
  D15: ['Nesting habitat', 'A hearing before restrictions'],
  D16: ['Food supplies', 'The preservation vote'],
  D17: ['Existing building rights', 'Marsh protection'],
  D18: ['Household income support', 'Farm irrigation'],
  D19: ['Owners’ water rights', 'Household water supplies'],
  D20: ['More affordable homes', 'Meadow protection'],
  D21: ['Travelers’ privacy', 'Sharing travel records'],
  D22: ['Joint port safety checks', 'National port control'],
  D23: ['Free expression', 'National jurisdiction'],
  D24: ['Immediate border checks', 'The travel agreement'],
  D25: ['Local redevelopment decisions', 'The historic courthouse'],
  D26: ['A national curriculum', 'More inclusive lessons'],
  D27: ['Local membership rules', 'Recognition of unmarried partners'],
  D28: ['A national calendar', 'Regional holidays'],
  D29: ['Training access for women', 'Local trainees first'],
  D30: ['The charity’s original rules', 'Aid based on need'],
  D31: ['Places for women', 'Selection by hardship'],
  D32: ['Traditional hospitality', 'Local families first'],
  D33: ['Relief based on losses', 'The residents’ vote'],
  D34: ['A citizens’ pension bonus', 'Constitutional limits'],
  D35: ['Equal shelter access', 'The spending limit'],
  D36: ['Local aid first', 'The majority vote'],
  D37: ['The hearing deadline', 'Extra detention for safety'],
  D38: ['The voter-approved ban', 'Freedom to protest'],
  D39: ['The publication delay', 'Immediate publication'],
  D40: ['The voter-approved capacity', 'A safer crowd limit'],
  D41: ['Patent owners’ discretion', 'The licensing agreement'],
  D42: ['Shared taxes for aid', 'National tax control'],
  D43: ['Protection from forced sales', 'National jurisdiction'],
  D44: ['Higher income support', 'Economic union membership'],
  D45: ['Wildlife migration routes', 'Local building decisions'],
  D46: ['A larger reservoir', 'National woodland rules'],
  D47: ['Woodland preservation', 'National harvest rules'],
  D48: ['Faster hospital access', 'Local road decisions'],
}

// Descriptive tags for recurring choices only. Never infer an opposite value from a loss.
const themes: Record<string,string> = {
  'Habitat protection': 'D13.A D15.A D17.B D20.B D45.A D47.A',
  'Local decision-making': 'D1.B D3.B D25.A D27.A D45.B D48.B',
  'National standards': 'D2.B D4.B D26.A D28.A D46.B D47.B',
  'Property rights': 'D2.A D3.A D17.A D19.A D41.A D43.A',
  'Public safety': 'D6.A D8.A D22.A D24.A D37.B D40.B',
  'Majority votes': 'D13.B D16.B D33.B D36.B D38.A D40.A',
  'National control': 'D9.B D12.B D22.B D23.B D42.B D43.B',
  'International agreements': 'D10.B D11.B D21.B D24.B D41.B D44.B',
  'Local residents first': 'D29.B D32.B D36.A',
  'Citizens first': 'D10.A D12.A D34.A',
  'Equal access regardless of citizenship': 'D9.A D11.A D33.A D35.A',
  'Access for women': 'D7.B D29.A D31.A',
  'Local traditions': 'D5.B D8.B D25.B D28.B D30.A D32.A',
  'Freedom of expression and assembly': 'D5.A D23.A D38.B D39.B',
  'Constitutional safeguards': 'D14.B D15.B D34.B D35.B D37.A D39.A',
  'Income support': 'D4.A D18.A D42.A D44.A',
  'Water supplies': 'D14.A D19.B D46.A',
}

export function preferredSide(a:PriorityAnswer|number|undefined){
  if(typeof a==='number'&&a!==0)return a>0?0:1
  return a==='onlyA'?0:a==='onlyB'?1:null
}

function directLabels(d:Group['d']):[string,string]{
 const initial=original.prompts.find(p=>p.id===d.source)
 const sides:[string,string]=d.reversed?[d.right,d.left]:[d.left,d.right]
 return !d.revised&&initial&&initial.left===sides[0]&&initial.right===sides[1]?labels[d.source]:sides
}
export function summarizePriorities(groups:Group[],demo=false){
  const rows=groups.map(({d,a,changed})=>({
    d,a,changed,conflict:d.bothBacked&&!demo,labels:directLabels(d),choice:preferredSide(d.normalized)
  }))
  const patterns=Object.entries(themes).map(([name,ids])=>{
    const options=ids.split(' ')
    const cases=rows.filter(({d,choice})=>!d.revised&&choice!==null&&options.some(id=>id.split('.')[0]===d.source))
    const wins=cases.filter(({d,choice})=>options.includes(d.source+(choice===0?'.A':'.B'))).length
    const sides=cases.map(({d})=>options.includes(d.source+'.A')?0:1)
    return {name,cases,sides,wins,total:cases.length}
  }).filter(p=>p.total>=2).sort((a,b)=>b.total-a.total||b.wins-a.wins||a.name.localeCompare(b.name))
  return {rows,patterns,decided:rows.filter(r=>r.choice!==null).length}
}
