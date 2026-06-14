'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AICoreCanvas } from '@/components/three/AICoreCanvas'
import { SmoothScrollProvider } from '@/components/ui/SmoothScrollProvider'
import { ArrowRight, Sparkles, Upload, LayoutDashboard, ChevronDown } from 'lucide-react'
import { NoiseBackground } from '@/components/ui/noise-background'
import FloatingDockDemo from '@/components/floating-dock-demo'
import ThemeToggle from '@/components/ui/ThemeToggle'
import Footer from '@/components/ui/Footer'

// Register ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger)

export default function Home() {
  const router = useRouter()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [scrollProgress, setScrollProgress] = useState(0)

  useGSAP(() => {
    if (!scrollContainerRef.current) return

    const sections = gsap.utils.toArray('.story-section')
    
    // Set initial states for all text blocks
    sections.forEach((sec: any, idx: number) => {
      const textBlock = sec.querySelector('.text-block')
      if (!textBlock) return
      if (idx === 0) {
        gsap.set(textBlock, { opacity: 1, y: 0 })
      } else {
        gsap.set(textBlock, { opacity: 0, y: 50 })
      }
    })

    // Single timeline for scroll animation matching the 3D particles transitions
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: scrollContainerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.5,
        onUpdate: (self) => {
          setScrollProgress(self.progress * 4)
        },
      },
    })

    // Section 0 fades out
    const tb0 = (sections[0] as any)?.querySelector('.text-block')
    if (tb0) {
      tl.to(tb0, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 0.25)
    }

    // Section 1 fades in and out
    const tb1 = (sections[1] as any)?.querySelector('.text-block')
    if (tb1) {
      tl.to(tb1, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 0.25)
      tl.to(tb1, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 1.25)
    }

    // Section 2 fades in and out
    const tb2 = (sections[2] as any)?.querySelector('.text-block')
    if (tb2) {
      tl.to(tb2, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 1.25)
      tl.to(tb2, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 2.25)
    }

    // Section 3 fades in and out
    const tb3 = (sections[3] as any)?.querySelector('.text-block')
    if (tb3) {
      tl.to(tb3, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 2.25)
      tl.to(tb3, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 3.25)
    }

    // Section 4 fades in
    const tb4 = (sections[4] as any)?.querySelector('.text-block')
    if (tb4) {
      tl.to(tb4, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 3.25)
    }
  }, { scope: scrollContainerRef })

  return (
    <SmoothScrollProvider>
      <div ref={scrollContainerRef} className="relative min-h-screen bg-transparent text-neutral-900 dark:text-white transition-colors duration-700 ease-in-out">
        
        {/* ── 3D Canvas Background ── */}
        <AICoreCanvas scrollProgress={scrollProgress} />

        {/* ── Premium Top Header ── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-neutral-200 dark:border-white/[0.04] bg-white/40 dark:bg-[#030303]/40 backdrop-blur-md transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
            <Link href="/" className="flex items-center gap-2 group">
              <svg className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(91,115,255,0.2)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad)" />
              </svg>
              <span className="font-display font-bold text-lg text-neutral-900 dark:text-white tracking-tight">
                ATLAS
              </span>
            </Link>

            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
              <FloatingDockDemo />
            </div>
            
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
              >
                <button
                  onClick={() => router.push('/dashboard/upload')}
                  className="group flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-xs font-semibold
                             text-white bg-black/95 hover:bg-black/85 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Understand ATLAS! <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </header>

        {/* ── Storytelling Sections ── */}

        {/* Phase 0: Intro (Sphere) */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-xl space-y-6 pt-16">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#38bdf8]">
              <Sparkles className="w-3.5 h-3.5" /> Introducing ATLAS
            </div>
            <h1 className="font-display text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.05] text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-white/60">
              Meet the AI Opportunity Core.
            </h1>
            <p className="text-sm md:text-base text-white/45 leading-relaxed">
              ATLAS maps your career dynamically. Not a static portfolio. Not a dry list of keywords. A living, interactive constellation of your skills and target markets.
            </p>
            <div className="flex items-center gap-6 pt-4">
              <button
                onClick={() => router.push('/dashboard/upload')}
                className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#5b73ff] hover:text-[#5b73ff]/80 transition-colors"
              >
                Ingest Resume <Upload className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 text-xs text-white/30 font-mono">
                Scroll to explore <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
              </div>
            </div>
          </div>
        </section>

        {/* Phase 1: Vortex Ingestion */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24 justify-end">
          <div className="text-block max-w-xl space-y-6 text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff]">
              01 · INGESTION
            </div>
            <h2 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-none">
              Dissolve Your Profile.
            </h2>
            <p className="text-sm md:text-base text-white/45 leading-relaxed ml-auto max-w-md">
              Drop your PDF resume and watch the ATLAS Core swallow and dissolve your credentials. We extract the raw textual experience and prepare for synthesis.
            </p>
          </div>
        </section>

        {/* Phase 2: Skills Extraction */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-xl space-y-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#a78bfa]">
              02 · GRAPH SYNTHESIS
            </div>
            <h2 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-none">
              Map the Skill Genome.
            </h2>
            <p className="text-sm md:text-base text-white/45 leading-relaxed max-w-md">
              Particles explode into clusters representing your specific languages, frameworks, developer tools, and cloud skills. See your professional identity mapped visually.
            </p>
          </div>
        </section>

        {/* Phase 3: Job Mapping */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24 justify-end">
          <div className="text-block max-w-xl space-y-6 text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#00c781]">
              03 · MARKET ALIGNMENT
            </div>
            <h2 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-none">
              Connect to Targets.
            </h2>
            <p className="text-sm md:text-base text-white/45 leading-relaxed ml-auto max-w-md">
              Your skill nodes link directly to active openings across FAANG, Unicorns, and startup hubs. Evaluate match ratings, difficulty ratings, and skill gaps dynamically.
            </p>
          </div>
        </section>

        {/* Phase 4: Pipeline tracker */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-xl space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#ff4545]">
                04 · PIPELINE CONTROL
              </div>
              <h2 className="font-display text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.05]">
                Propel Your Pipeline.
              </h2>
              <p className="text-sm md:text-base text-white/45 leading-relaxed max-w-md">
                One-click ATS-tailored cover letter generations, custom question answers, and an automated drag-and-drop kanban pipeline tracker.
              </p>
            </div>
            <div className="pt-2">
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
              >
                <button
                  onClick={() => router.push('/dashboard/upload')}
                  className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-[10px] text-xs font-semibold
                             text-white bg-black/95 hover:bg-black/85 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Launch ATLAS Dashboard
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </section>

        {/* ── Premium Footer ── */}
        <Footer />

      </div>
    </SmoothScrollProvider>
  )
}
