'use client'

import { useEffect, useState } from 'react'
import { logo, logoColors } from './logo-paths'
import './brand.css'

// The header outlives in-site navigation, so this only matters if it is ever mounted again: still one run per page load.
let played = false

const stroke = { fill: 'none', strokeLinecap: 'round' } as const

/** The header logo. On page load its two strands wind in and replace a plain x; after that it is a still drawing. */
export default function Brand() {
  const [play, setPlay] = useState(!played)
  useEffect(() => { played = true }, [])
  const { front, back } = logoColors.light

  return <svg className="brand-logo" role="img" aria-label="Polyaxis" viewBox={logo.viewBox}>
    {play && <>
      <g transform={logo.plainPlace}>
        <g className="brand-old" opacity="0"><path fill="currentColor" transform={logo.plainCentre} d={logo.x}/></g>
      </g>
      <mask id="brand-gap" maskUnits="userSpaceOnUse" x="-80" y="-80" width="210" height="210">
        <path fill="#fff" d="M-80-80h210v210h-210z"/>
        <path className="brand-g" {...stroke} stroke="#000" strokeWidth={logo.cut} d={logo.frontRun}/>
      </mask>
      <g transform={logo.place}>
        <g className="brand-tie"><g transform={logo.centre}>
          <g className="brand-fly" opacity="0" mask="url(#brand-gap)">
            <path className="brand-p" {...stroke} stroke={back} strokeWidth={logo.width} d={logo.backRun}/>
          </g>
        </g></g>
      </g>
    </>}
    <path fill="currentColor" d={logo.before}/>
    <path className={play ? 'brand-is' : undefined} fill="currentColor" d={logo.after}/>
    <g transform={logo.place}>
      <g className={play ? 'brand-tie' : undefined} onAnimationEnd={e => { if (e.animationName === 'brand-tie') setPlay(false) }}>
        <g transform={logo.centre}>
          {play && <g className="brand-fly" opacity="0">
            <path className="brand-v" {...stroke} stroke={front} strokeWidth={logo.width} d={logo.frontRun}/>
          </g>}
          <g className={play ? 'brand-set' : undefined}>
            <path fill={back} d={logo.back}/>
            <path fill={front} d={logo.front}/>
          </g>
        </g>
      </g>
    </g>
  </svg>
}
