import React from 'react'
import { ImageResponse } from 'next/og'
import { shareFormats, waveform, type ShareFormat, type ShareSnapshot } from './model'

export const imageHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer'
}

export function ShareCard({ snapshot, format }: { snapshot: ShareSnapshot; format: ShareFormat }) {
  const story = format === 'story'
  const { width, height } = shareFormats[format]
  const pad = story ? 72 : 44
  const chartWidth = width - pad * 2 - (story ? 48 : 36) - 2
  const chartHeight = story ? 690 : 210
  const { points, paths, bars } = waveform(snapshot, chartWidth, chartHeight)
  const missing = points.some(p => p.score === null)
  return (
    <div style={{ width, height, display: 'flex', flexDirection: 'column', padding: pad,
      color: '#f7f5ff', background: 'linear-gradient(145deg, #1e1b3b, #101126 68%, #24204b)',
      fontFamily: 'sans-serif', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontWeight: 700, fontSize: story ? 38 : 29 }}>
          <svg width="42" height="42" viewBox="0 0 40 40" fill="none">
            <path stroke="#39e5db" strokeWidth="6" strokeLinecap="round" d="M4 17v7M12 11v11M20 7v18"/>
            <path stroke="#8896ff" strokeWidth="6" strokeLinecap="round" d="M28 16v15M36 22v11"/>
          </svg>
          Polyaxis
        </div>
        <div style={{ display: 'flex', fontSize: story ? 26 : 18, color: '#c4c1df', letterSpacing: 2 }}>
          {points.length} DIMENSIONS
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 21 : 6 }}>
        <div style={{ fontSize: story ? 96 : 53, letterSpacing: -3, fontWeight: 700, lineHeight: 1.08 }}>
          My political signature
        </div>
        <div style={{ color: '#c4c1df', fontSize: story ? 34 : 23 }}>
          A profile across measured political dimensions.
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', border: '1px solid #696387',
        borderRadius: 24, padding: story ? 24 : 18, background: '#16162e' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#bfbad7',
          fontSize: story ? 23 : 15, marginBottom: 13 }}>
          <span>POSITIVE POLE</span><span>+100</span>
        </div>
        <svg width={chartWidth} height={chartHeight} viewBox={'0 0 '+chartWidth+' '+chartHeight}>
          <defs><linearGradient id="spectrum"><stop stopColor="#48e4d4"/><stop offset=".5" stopColor="#8e9dff"/><stop offset="1" stopColor="#cc8bfc"/></linearGradient></defs>
          {[.05,.275,.5,.725,.95].map((t,i) => <line key={i} x1="0" y1={chartHeight*t} x2={chartWidth} y2={chartHeight*t} stroke={i===2?'#a19abe':'#393652'} strokeWidth={i===2?2:1} strokeDasharray={i===2?'0':'3 7'}/>)}
          {bars.map((p,i) => <line key={i} x1={p.x} x2={p.x} y1={chartHeight/2} y2={p.y} stroke={p.x < chartWidth*.4?'#48e4d4':p.x<chartWidth*.68?'#8e9dff':'#cc8bfc'} strokeWidth={story?3:2.5} opacity=".38"/>)}
          {paths.map((d,i) => <path key={i} d={d} fill="none" stroke="#b4b9ff" strokeWidth={story?4.5:3.5} strokeLinecap="round"/>)}
          {points.map(p => p.y === null ? <circle key={p.id} cx={p.x} cy={chartHeight/2} r="5" fill="#16162e" stroke="#77718c" strokeWidth="2"/> :
            <circle key={p.id} cx={p.x} cy={p.y} r={story?6:4.5} fill="#f7f5ff" stroke="#8e9dff" strokeWidth="2"/>)}
        </svg>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#bfbad7',
          fontSize: story ? 23 : 15, marginTop: 10 }}>
          <span>NEGATIVE POLE</span><span>-100</span>
        </div>
        <div style={{ display: 'flex', marginTop: story ? 25 : 10, fontSize: story ? 20 : 15, color: '#d8d3ee' }}>
          {points.map(p => <div key={p.id} style={{ display: 'flex', width: chartWidth / points.length, justifyContent: 'center' }}>{p.id}</div>)}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 16 : 4 }}>
        <div style={{ fontSize: story ? 27 : 18, color: '#c4c1df' }}>
          {missing ? 'Open markers = no scored primary answers.' : 'Each dot represents a stored dimension score.'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #696387', paddingTop: story ? 27 : 12 }}>
          <span style={{ color: '#5be8dc', fontSize: story ? 41 : 24, fontWeight: 700 }}>Find your own signature</span>
          <span style={{ color: '#ddd7f6', fontSize: story ? 30 : 19 }}>Polyaxis</span>
        </div>
      </div>
    </div>
  )
}

export function renderShareImage(snapshot: ShareSnapshot, format: ShareFormat) {
  return new ImageResponse(<ShareCard snapshot={snapshot} format={format}/>, {
    ...shareFormats[format], headers: imageHeaders
  })
}




