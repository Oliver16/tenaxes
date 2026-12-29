import test from 'node:test'
import assert from 'node:assert/strict'
import {homeProfiles} from './home-profiles.ts'
import {rotation} from './home-rotation.ts'
import {leanName} from './lean-labels.ts'

test('the demo visits every example once with distinct neighboring labels and shapes, including the loop seam',()=>{
  const profiles=homeProfiles()
  const ordered=rotation(profiles)
  assert.equal(new Set(ordered).size,profiles.examples.length)
  assert.ok(ordered.every(p=>profiles.examples.includes(p)))
  const focus=ordered[0].top[0]
  const labels=p=>p.shared.length?p.shared.slice(0,3).map(t=>t.label):
    [leanName(profiles.axes[p.top[0]].id,p.values[p.top[0]])]
  for(const [i,a] of ordered.entries()){
    const b=ordered[(i+1)%ordered.length]
    const rms=Math.sqrt(a.values.reduce((n,v,k)=>n+((v??0)-(b.values[k]??0))**2,0)/a.values.length)
    assert.ok(rms>=40)
    assert.ok(Math.abs(a.values[focus]-b.values[focus])>=10)
    assert.ok(labels(a).every(label=>label&&!labels(b).includes(label)))
  }
})
