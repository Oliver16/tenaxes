'use client'

import { useEffect, useState } from 'react'
import { logo, logoColors } from './logo-paths'
import { backBands, cells, frontBands } from './logo-traits'
import './brand.css'

// The header outlives in-site navigation, so this only matters if it is ever mounted again: still one run per page load.
let played = false

const at = (start: number, last?: number) => ({ animationDelay: `${start}s`, animationDuration: last ? `${last}s` : undefined })

/** The header logo. On page load colour flashes through the black word from bottom left to top right and only the x
    keeps it; after that it is a still drawing. */
export default function Brand() {
  const [play, setPlay] = useState(!played)
  useEffect(() => { played = true }, [])
  const { front, back } = logoColors.light

  return <svg className="brand-logo" role="img" aria-label="Polyaxis" viewBox={logo.viewBox}>
    <path fill="currentColor" d={logo.before + logo.after}/>
    {play && <>
      <clipPath id="brand-letters"><path d={logo.before + logo.after}/></clipPath>
      <clipPath id="brand-front"><path d={logo.front}/></clipPath>
      <clipPath id="brand-back"><path d={logo.back}/></clipPath>
      <g clipPath="url(#brand-letters)">
        {cells.map(([x, y, width, height, fill, start, last], i) => <rect key={i} className="brand-cell" opacity="0"
          x={x} y={y} width={width} height={height} rx={Math.min(1, height / 2.2)} fill={fill} style={at(start, last)}/>)}
      </g>
    </>}
    <g transform={`${logo.place} ${logo.centre}`}>
      {/* the bands ease away once they are covered: two layers draw a heavier edge than one, and dropping them at once shows */}
      {play && <g className="brand-under" onAnimationEnd={e => { if (e.animationName === 'brand-under') setPlay(false) }}>
        {([['back', backBands], ['front', frontBands]] as const).map(([strand, bands]) =>
          <g key={strand} clipPath={`url(#brand-${strand})`}>
            {bands.map(([d, , start], i) => <path key={i} className="brand-ink" opacity="0" fill="currentColor"
              stroke="currentColor" strokeWidth="2.6" d={d} style={at(start)}/>)}
            {bands.map(([d, fill, start], i) => <path key={i} className="brand-band" fill={fill} d={d} style={at(start)}/>)}
          </g>)}
      </g>}
      <g className={play ? 'brand-x brand-set' : 'brand-x'}>
        <path fill={back} d={logo.back}/>
        <path fill={front} d={logo.front}/>
      </g>
    </g>
  </svg>
}
