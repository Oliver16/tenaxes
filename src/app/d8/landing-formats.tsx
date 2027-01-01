// The usual ways a political test hands back its result: a dot on a compass, a point in a cube, a row of sliders.
// Generic drawings with made-up scores, kept consistent with the numbers printed under them.

const COMPASS = { economic: -3.5, social: 3 }
// placed so the dot stays clear of the cube's own edges
const CUBE = { economic: -3.5, social: 3, foreign: 1 }
const SLIDERS: [string, string, number, string, string][] = [
  ['Equality', 'Markets', 66, '#f2a09b', '#f3d27a'],
  ['Nation', 'World', 41, '#f3b98a', '#8fcfc6'],
  ['Order', 'Liberty', 57, '#96bfec', '#efe08c'],
  ['Tradition', 'Progress', 38, '#d3b2e6', '#a5d79f'],
]
const signed = (x: number) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(1)

function Compass() {
  const x = 50 + COMPASS.economic * 5, y = 50 - COMPASS.social * 5
  return (
    <div className="f-compass">
      <span className="n">Authoritarian</span><span className="s">Libertarian</span><span className="w">Left</span><span className="e">Right</span>
      <svg viewBox="0 0 100 100">
        <path d="M0 0h50v50H0z" fill="#f2a09b" /><path d="M50 0h50v50H50z" fill="#96bfec" /><path d="M0 50h50v50H0z" fill="#a5d79f" /><path d="M50 50h50v50H50z" fill="#d3b2e6" />
        <path d="M10 0v100M20 0v100M30 0v100M40 0v100M60 0v100M70 0v100M80 0v100M90 0v100M0 10h100M0 20h100M0 30h100M0 40h100M0 60h100M0 70h100M0 80h100M0 90h100" stroke="#fff" strokeOpacity=".45" strokeWidth=".5" fill="none" />
        <path d="M50 0v100M0 50h100" stroke="#17171c" strokeWidth="1.1" /><path d="M.5.5h99v99H.5z" fill="none" stroke="#17171c" />
        <circle cx={x} cy={y} r="4" fill="#d92f49" stroke="#17171c" strokeWidth="1.3" />
      </svg>
    </div>
  )
}

/** Cabinet view: economic runs right, social runs up, foreign runs back. */
const at = (e: number, s: number, f: number): [number, number] => { const k = (f + 10) / 20; return [4 + (e + 10) * 3.15 + k * 31, 97 - (s + 10) * 3.15 - k * 28] }
const poly = (...p: [number, number, number][]) => p.map(q => at(...q).map(n => n.toFixed(1)).join(',')).join(' ')
function Cube() {
  const { economic: e, social: s, foreign: f } = CUBE, [x, y] = at(e, s, f), [fx, fy] = at(e, -10, f)
  return (
    <div className="f-cube">
      <svg viewBox="0 0 102 100">
        <polygon points={poly([-10, -10, 10], [10, -10, 10], [10, 10, 10], [-10, 10, 10])} fill="#96bfec" />
        <polygon points={poly([-10, -10, -10], [10, -10, -10], [10, -10, 10], [-10, -10, 10])} fill="#a5d79f" />
        <polygon points={poly([-10, -10, -10], [-10, -10, 10], [-10, 10, 10], [-10, 10, -10])} fill="#f2a09b" />
        {/* three numbers, three lines: height drops to the floor, and two lines along the floor reach its edges */}
        <g stroke="#17171c" strokeWidth=".8" strokeDasharray="2 1.8" fill="none">
          <path d={`M${x} ${y}V${fy}`} /><polyline points={poly([e, -10, f], [-10, -10, f])} /><polyline points={poly([e, -10, f], [e, -10, -10])} />
        </g>
        {[at(-10, -10, f), at(e, -10, -10), [fx, fy]].map(([px, py], i) => <circle key={i} cx={px} cy={py} r="1.3" fill="#17171c" />)}
        <circle cx={x} cy={y} r="4" fill="#d92f49" stroke="#17171c" strokeWidth="1.3" />
        <g stroke="#17171c" strokeWidth="1" fill="none" strokeLinejoin="round">
          <polygon points={poly([-10, -10, -10], [10, -10, -10], [10, 10, -10], [-10, 10, -10])} />
          <polyline points={poly([-10, 10, -10], [-10, 10, 10], [10, 10, 10], [10, -10, 10], [10, -10, -10])} /><polyline points={poly([10, 10, -10], [10, 10, 10])} />
        </g>
      </svg>
    </div>
  )
}

function Sliders() {
  return (
    <div className="f-sliders">
      {SLIDERS.map(([a, b, n, ca, cb]) => (
        <div key={a} data-kick="">
          <p><span>{a}</span><span>{b}</span></p>
          <div><i style={{ width: n + '%', background: ca }}>{n}%</i><i style={{ background: cb }}>{100 - n}%</i></div>
        </div>
      ))}
    </div>
  )
}

/** data-kick marks each thing the returning ring knocks away. */
export function Formats() {
  return (
    <>
      <div className="fmt" data-kick=""><Compass /></div>
      <div className="fmt" data-kick=""><Cube /></div>
      <div className="fmt"><Sliders /></div>
    </>
  )
}
export const CAPTIONS = [
  ['2', 'numbers', signed(COMPASS.economic) + ', ' + signed(COMPASS.social)],
  ['3', 'numbers', [CUBE.economic, CUBE.social, CUBE.foreign].map(signed).join(', ')],
  ['4', 'numbers', SLIDERS.map(x => x[2]).join(', ')],
]
