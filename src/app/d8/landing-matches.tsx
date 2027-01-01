'use client'

import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useExamples } from './landing-context'
import { ComparedWith } from './landing-profiles'
import { useReveal } from './landing-reveal'

const VIEWS = [
  { id: 1, label: 'Example A' },
  { id: 2, label: 'Example B' },
  { id: 3, label: 'Both' },
]

/** A strip of uneven trait cells, nine rows deep, that the names are cut from while they arrive. */
function cells(colours: string[], fill: number): string {
  let seed = 7, out = ''
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < 9; y++) for (let x = 0; x < 60;) {
    const w = 2 + Math.floor(next() * next() * 9), c = colours[Math.floor(next() * colours.length)]
    if (next() < fill) out += `<rect x="${x}" y="${y}" width="${w - .5}" height=".74" fill="${c}"/>`
    x += w
  }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 9" preserveAspectRatio="none">${out}</svg>`)}")`
}
const CELLS = {
  '--hot': cells(['#5939df', '#8a70ff', '#db3a9c', '#f55fb0', '#1a8fe0'], 1),
  '--cool': cells(['#b9b4cf', '#a5a0bf', '#c9c5dc', '#8fc3e6', '#7fcdc7'], .8),
} as CSSProperties

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function Matches() {
  const { DATA } = useExamples()
  const [view, setView] = useState(1), compared = useContext(ComparedWith)
  const wall = useRef<HTMLUListElement>(null), state = useReveal(wall, .2), before = useRef(view)
  const held = (m: number, v: number) => (v === 3 ? m === 3 : (m & v) > 0)
  const count = DATA.names.filter(x => held(x[1], view)).length, s = DATA.shared

  /** Runs the given names, each starting when the sweep from right to left reaches it. */
  const sweep = (which: (i: number) => boolean, seconds: number) => {
    const ul = wall.current
    if (!ul || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = ul.getBoundingClientRect(), items = Array.from(ul.children) as HTMLElement[]
    const at = items.map(li => li.getBoundingClientRect())
    items.forEach((li, i) => {
      if (!which(i)) return
      const across = 1 - (at[i].left + at[i].width / 2 - box.left) / box.width, down = (at[i].top - box.top) / (box.height || 1)
      li.style.setProperty('--d', ((across * .8 + down * .35) * seconds).toFixed(2) + 's')
      li.classList.add('run')
    })
  }
  useLayout(() => { if (state === 'go') sweep(() => true, 1.1) }, [state])
  useLayout(() => {
    const was = before.current
    before.current = view
    if (was !== view && state !== 'wait') sweep(i => held(DATA.names[i][1], view) && !held(DATA.names[i][1], was), .5)
  }, [view])

  return (
    <section className="matches" aria-labelledby="m-h">
      <div className="in">
        <div className="m-head">
          <h2 id="m-h">You will probably fit more than one label.</h2>
          <p>Your answers are compared with {compared && compared.profiles + ' '}political traditions, tendencies and positions, each on its own defining beliefs. {compared?.stances && 'Your results also cover positions on single issues, such as guns, immigration and trade. '}Many overlap or answer different questions, so several can fit at once. You see which ones you hold, where you agree and where you differ. There is no similarity percentage.{compared && compared.profiles !== DATA.names.length && ` The two examples below were compared with ${DATA.names.length} of the ${compared.profiles}.`}</p>
        </div>
        <div className="m-bar">
          <div className="seg" role="group" aria-label="Whose matches to show">
            {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
          </div>
          <p aria-live="polite">{view === 3 ? <><b>{count}</b> full matches in common</> : <><b>{count}</b> full matches</>}</p>
        </div>
        <ul ref={wall} className={'wall' + (state === 'wait' ? ' wait' : '')} style={CELLS}
          onAnimationEnd={e => { if (e.animationName === 'd8l-close') (e.target as HTMLElement).classList.remove('run') }}>
          {DATA.names.map(([n, m]) => <li key={n} className={held(m, view) ? 'on' : undefined}>{n}{held(m, view) && <span className="sr"> (full match)</span>}</li>)}
        </ul>
        <p className="m-foot"><b>{s.name}</b>{s.agree.every(n => n === s.core) ? <> is on both lists. Both examples agree with all {s.core} of its defining beliefs. These are the same two genomes that differ on {DATA.count.different} bands.</> : <> is on both lists. Example A agrees with {s.agree[0]} of its {s.core} defining beliefs and Example B with {s.agree[1] === s.core ? 'all ' + s.core : s.agree[1]}. Neither opposes any of them. These are the same two genomes that differ on {DATA.count.different} bands.</>}</p>
      </div>
    </section>
  )
}
