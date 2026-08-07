'use client'

import { useRef, useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

interface ScrollRevealProps {
  children: React.ReactNode
  className?: string
  distance?: number
  duration?: number
  delay?: number
  stagger?: boolean
  staggerAmount?: number
}

export function ScrollReveal({
  children,
  className,
  distance = 40,
  duration = 0.65,
  delay = 0,
  stagger = false,
  staggerAmount = 0.08,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const targets = stagger ? Array.from(el.children) : [el]

    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { y: distance, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration,
          delay,
          ease: 'power3.out',
          stagger: stagger ? staggerAmount : 0,
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            toggleActions: 'play none none none',
          },
        }
      )
    }, el)

    return () => ctx.revert()
  }, [distance, duration, delay, stagger, staggerAmount])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
