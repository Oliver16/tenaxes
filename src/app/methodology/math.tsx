import katex from 'katex'

/** Equations are set on the server. The page sends finished HTML plus MathML for screen readers, and no script. */
const set = (tex: string, displayMode: boolean) => ({ __html: katex.renderToString(tex, { displayMode, throwOnError: true }) })
/** Several equations in one box sit side by side, or stack where there is no room. */
export const Eq = ({ children }: { children: string | string[] }) => (
  <div className="eq" tabIndex={0} role="group" aria-label="Equation">{[children].flat().map(tex => <div key={tex} dangerouslySetInnerHTML={set(tex, true)} />)}</div>
)
export const M = ({ children }: { children: string }) => <span dangerouslySetInnerHTML={set(children, false)} />
