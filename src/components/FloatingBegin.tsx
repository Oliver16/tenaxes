'use client'

import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'

export default function FloatingBegin() {
  const link = useRef<HTMLAnchorElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const header = document.querySelector('.launch-header')
    if (!header) return
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0)
    })
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const pill = link.current
    if (!visible || !pill) return
    let frame = 0
    function position() {
      frame = 0
      if (!pill) return
      const rect = pill.getBoundingClientRect()
      const bottom = window.innerHeight - parseFloat(getComputedStyle(pill).bottom)
      const overlaps = (top: number) => {
        for (const control of Array.from(document.querySelectorAll('.ex :is(button,select,summary,a):not(.floating-begin)'))) {
          const box = control.getBoundingClientRect()
          if (box.right > rect.left - 8 && box.left < rect.right + 8 &&
              box.bottom > top - 8 && box.top < top + rect.height + 8) return true
        }
        return false
      }
      const home = bottom - rect.height
      const target = [home, 16, 80, home - 64].find(y => y >= 0 && !overlaps(y))
      pill.style.visibility = target === undefined ? 'hidden' : ''
      pill.style.transform = target === undefined || target === home ? '' : 'translateY(' + (target - home) + 'px)'
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(position) }
    const resize = new ResizeObserver(schedule)
    resize.observe(document.body)
    position()
    window.addEventListener('scroll', schedule, {passive:true})
    window.addEventListener('resize', schedule)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [visible])

  return visible ? (
    <Link ref={link} href="/survey" className="floating-begin">
      Begin <span aria-hidden="true">&#8599;</span>
    </Link>
  ) : null
}
