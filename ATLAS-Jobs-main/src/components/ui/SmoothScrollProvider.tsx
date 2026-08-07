'use client'

import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** Returns true when running inside Safari (desktop or iOS). */
function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /Safari/.test(ua) && !/Chrome/.test(ua) && !/Chromium/.test(ua)
}

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    // Safari has first-class momentum scrolling built-in. Layering Lenis on
    // top creates double-scroll jank and misaligns ScrollTrigger positions.
    // We skip Lenis entirely on Safari and wire ScrollTrigger to native events.
    if (isSafari()) {
      ScrollTrigger.defaults({ scroller: window })
      const onScroll = () => ScrollTrigger.update()
      window.addEventListener('scroll', onScroll, { passive: true })
      return () => window.removeEventListener('scroll', onScroll)
    }

    const lenis = new Lenis({
      // lerp = linear interpolation strength (0 = instant, 1 = never moves)
      // 0.08 gives the premium "buttery" trail without ever getting stuck
      lerp: 0.08,
      smoothWheel: true,
      // How fast mouse wheel scrolls (1.0 = natural, higher = faster)
      wheelMultiplier: 1.0,
      // How fast touchpad/touch gestures scroll
      touchMultiplier: 1.8,
      // Prevent browser scroll-behavior from fighting Lenis
      syncTouch: false,
    })

    // Connect Lenis scroll events to GSAP ScrollTrigger updates
    lenis.on('scroll', () => {
      ScrollTrigger.update()
    })

    // Sync GSAP ticker with Lenis raf — this is the heartbeat
    const updateTicker = (time: number) => {
      lenis.raf(time * 1000)
    }

    gsap.ticker.add(updateTicker)
    // Disable lag smoothing so scroll never freezes mid-way
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(updateTicker)
      lenis.destroy()
    }
  }, [])

  return <>{children}</>
}
