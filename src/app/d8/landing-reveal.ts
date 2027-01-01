import { useEffect, useState, type RefObject } from 'react'

/** Holds a section back until it is scrolled to, then lets it play once. Returns '' where nothing should move: on the
 *  server, with reduced motion, or when the page opens already past it. */
export function useReveal(ref: RefObject<HTMLElement>, share = .35): '' | 'wait' | 'go' {
  const [state, setState] = useState<'' | 'wait' | 'go'>('')
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < innerHeight) return
    setState('wait')
    // a tall element can never show a large share of itself, so a fixed slice of the window is enough too
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.intersectionRatio >= share || e.intersectionRect.height > innerHeight * .4) { setState('go'); io.disconnect() }
    }), { threshold: [0, .05, .1, .15, .2, .25, .3, share, .5] })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, share])
  return state
}
