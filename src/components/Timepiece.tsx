'use client'

import { useEffect, useRef } from 'react'

export default function Timepiece() {
  const dial = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = dial.current
    if (!el || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.classList.add('sweeping')
      else el.classList.remove('sweeping')
    }, { threshold: .3 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return <div className="timepiece" ref={dial} aria-hidden="true">
    <svg viewBox="0 0 400 400">
      {Array.from({length:120},(_,i)=><line key={i} transform={'rotate('+i*3+' 200 200)'} x1="200" x2="200" y1="20" y2={i%10===0?68:(40+12*Math.cos(i*.4)).toFixed(4)} stroke={i<90?(i<45?'#78efed':'#ab98ff'):'#334155'} strokeWidth={i%10?1.4:3} className={i<90?'elapsed':''} style={{animationDelay:i*18+'ms'}}/>)}
      <circle cx="200" cy="200" r="125" fill="none" stroke="#79caff44" strokeDasharray="1 5"/>
      <g className="minute-hand" transform="rotate(270 200 200)">
        <circle cx="200" cy="75" r="4" fill="#dcceff"/>
        <path d="M200 69V16" stroke="#dcceff" strokeWidth="2"/>
      </g>
    </svg>
    <span>45<small>minutes</small></span>
  </div>
}
