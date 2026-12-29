import SearchGuide from '@/components/SearchGuide'
import { publicMetadata } from '@/lib/search'

export const metadata = publicMetadata('/political-personality-test')

const choices = [
  ['Pace of reform','A city agrees to replace its property tax system. Would you switch next year so households get relief sooner, or phase it in over five years to limit sudden increases for others?', 'You can support the same reform as someone else and have very different tolerances for the disruption it brings.'],
  ['Who gets to decide','A reservoir is running low. Should elected officials set water restrictions in public meetings, or should engineers change them as conditions shift?', 'Both approaches can use the same forecast. The dividing line is who has authority when technical judgment and public preferences differ.'],
  ['Limits on majority rule','A popular proposal would change the rules for future elections. Should a simple majority be enough, or should the change require broader agreement across two elections?', 'A higher threshold can protect a minority today and make it harder to overturn an unfair rule tomorrow.'],
]

export default function Personality() {
  return <SearchGuide path="/political-personality-test" title="What’s your political personality?"
    intro="How you make a political decision can be as revealing as the side you choose. Polyaxis looks at your political style, including whom you trust with power and how quickly you want change.">
    <section>
      <h2>Three decisions to try</h2>
      <p>Pick a side in each example before opening the explanation. These examples are for reflection and don’t count toward your test.</p>
      {choices.map(([name,question,note])=><div className="mt-6 rounded-2xl bg-white p-6" key={name}>
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-violet-800">{name}</h3>
        <p>{question}</p>
        <details className="mt-3"><summary className="cursor-pointer py-2 font-semibold">What does this reveal?</summary><p>{note}</p></details>
      </div>)}
    </section>
    <section>
      <h2>What if my answers seem inconsistent?</h2>
      <p>You might trust engineers to set emergency water limits but insist that voters approve permanent restrictions. Ask which detail changed your mind. Did the urgency matter, or was it the duration of the rule?</p>
      <p>The full test compares principles with practical choices across multiple questions. A gap gives you a place to investigate. A single answer can’t tell you why you made an exception.</p>
    </section>
    <section>
      <h2>Is this a general personality test?</h2>
      <p>Polyaxis explores political values and decision-making. It doesn’t measure traits like extraversion or give you a psychological diagnosis. Your report shows which positions your answers support and where evidence is mixed.</p>
      <p>The full political personality test takes about 45 minutes. You can try six questions first, and you don’t need an account to see your results.</p>
    </section>
  </SearchGuide>
}
