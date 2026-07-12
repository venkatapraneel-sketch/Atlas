'use client'

import { useRef, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AICoreCanvas } from '@/components/three/AICoreCanvas'
import { SmoothScrollProvider } from '@/components/ui/SmoothScrollProvider'
import { ArrowRight, Sparkles, Upload, ChevronDown, Zap, Target, BarChart3 } from 'lucide-react'
import { NoiseBackground } from '@/components/ui/noise-background'

gsap.registerPlugin(ScrollTrigger)

export default function Home() {
  const router = useRouter()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [canvasReady, setCanvasReady] = useState(false)

  // Signal that canvas should mount after hydration
  useEffect(() => {
    const t = setTimeout(() => setCanvasReady(true), 100)
    return () => clearTimeout(t)
  }, [])

  useGSAP(() => {
    if (!scrollContainerRef.current) return

    const sections = gsap.utils.toArray('.story-section')
    sections.forEach((sec: any, idx: number) => {
      const textBlock = sec.querySelector('.text-block')
      if (!textBlock) return
      if (idx === 0) {
        gsap.set(textBlock, { opacity: 1, y: 0 })
      } else {
        gsap.set(textBlock, { opacity: 0, y: 60 })
      }
    })

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: scrollContainerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
        onUpdate: (self) => {
          setScrollProgress(self.progress * 4)
        },
      },
    })

    const getBlock = (i: number) => (sections[i] as any)?.querySelector('.text-block')

    const tb0 = getBlock(0)
    if (tb0) tl.to(tb0, { opacity: 0, y: -40, duration: 0.5 }, 0.2)

    const tb1 = getBlock(1)
    if (tb1) {
      tl.to(tb1, { opacity: 1, y: 0, duration: 0.5 }, 0.3)
      tl.to(tb1, { opacity: 0, y: -40, duration: 0.5 }, 1.2)
    }

    const tb2 = getBlock(2)
    if (tb2) {
      tl.to(tb2, { opacity: 1, y: 0, duration: 0.5 }, 1.3)
      tl.to(tb2, { opacity: 0, y: -40, duration: 0.5 }, 2.2)
    }

    const tb3 = getBlock(3)
    if (tb3) {
      tl.to(tb3, { opacity: 1, y: 0, duration: 0.5 }, 2.3)
      tl.to(tb3, { opacity: 0, y: -40, duration: 0.5 }, 3.2)
    }

    const tb4 = getBlock(4)
    if (tb4) tl.to(tb4, { opacity: 1, y: 0, duration: 0.5 }, 3.3)
  }, { scope: scrollContainerRef })

  return (
    <SmoothScrollProvider>
      <div ref={scrollContainerRef} className="relative text-white">

        {/* ── Hero ambient gradient (always visible, no WebGL needed) ── */}
        <div className="fixed inset-0 -z-20 bg-[#030303]">
          {/* Radial glow anchored right — always rendered */}
          <div
            className="absolute right-0 top-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle at 70% 50%, rgba(91,115,255,0.13) 0%, rgba(0,199,129,0.07) 40%, transparent 70%)',
            }}
          />
          <div
            className="absolute right-[10%] top-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(56,189,248,0.10) 0%, transparent 70%)',
              animation: 'pulse 6s ease-in-out infinite',
            }}
          />
          {/* Grid lines subtle overlay */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.025]"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)',
              backgroundSize: '80px 80px',
            }}
          />
        </div>

        {/* ── 3D Particle Canvas (right half of screen) ── */}
        {canvasReady && <AICoreCanvas scrollProgress={scrollProgress} />}



        {/* ── Top Header ── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-white/[0.04] bg-[#030303]/50 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group">
              <svg className="w-8 h-8 group-hover:scale-105 transition-transform duration-300 drop-shadow-[0_0_12px_rgba(91,115,255,0.4)]" viewBox="0 0 100 100" fill="none">
                <defs>
                  <linearGradient id="logo-g" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-g)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-g)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-g)" />
              </svg>
              <span className="font-bold text-lg tracking-tight text-white">ATLAS</span>
            </Link>

            <div className="flex items-center gap-3">
              <Link href="/sign-in" className="text-xs text-white/50 hover:text-white/80 transition-colors font-mono px-3 py-2">
                Sign in
              </Link>
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={['#5b73ff', '#00c781', '#38bdf8']}
              >
                <button
                  onClick={() => router.push('/dashboard')}
                  className="group flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-xs font-semibold text-white bg-black/95 hover:bg-black/80 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Launch Dashboard <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </header>

        {/* ── Scroll Sections (5 panels × 100vh) ── */}

        {/* Section 0 — Hero */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-lg space-y-7 pt-16">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.1em] text-[#38bdf8]">
              <Sparkles className="w-3.5 h-3.5" /> Introducing ATLAS
            </div>

            <h1 className="font-bold text-5xl md:text-7xl tracking-tight leading-[1.02]">
              <span className="text-transparent bg-clip-text bg-gradient-to-br from-white via-white to-white/50">
                Meet the AI<br />Opportunity<br />Core.
              </span>
            </h1>

            <p className="text-sm md:text-base text-white/40 leading-relaxed max-w-sm">
              ATLAS maps your career dynamically — a living constellation of skills, companies, and opportunities shaped around you.
            </p>

            {/* Stat badges */}
            <div className="flex items-center gap-4 pt-1">
              {[
                { label: 'Active Jobs', value: '10k+' },
                { label: 'Companies', value: '500+' },
                { label: 'Match Engines', value: '14' },
              ].map((s) => (
                <div key={s.label} className="flex flex-col">
                  <span className="text-base font-bold text-white">{s.value}</span>
                  <span className="text-[10px] font-mono text-white/30 uppercase tracking-wider">{s.label}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-6 pt-2">
              <button
                onClick={() => router.push('/dashboard')}
                className="flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#5b73ff] to-[#4460e8] hover:opacity-90 transition-all shadow-[0_0_30px_rgba(91,115,255,0.3)] active:scale-[0.98] cursor-pointer"
              >
                Get Started <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1.5 text-xs text-white/25 font-mono cursor-default select-none">
                Scroll to explore <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
              </div>
            </div>
          </div>
        </section>

        {/* Section 1 — Ingestion */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24 justify-end">
          <div className="text-block max-w-lg space-y-6 text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.1em] text-[#5b73ff]">
              01 · INGESTION
            </div>
            <h2 className="font-bold text-4xl md:text-6xl tracking-tight leading-none">
              Dissolve Your<br />Profile.
            </h2>
            <p className="text-sm md:text-base text-white/40 leading-relaxed ml-auto max-w-sm">
              Drop your PDF. The ATLAS Core extracts every credential, project, and skill signal — preparing for synthesis.
            </p>
            <div className="flex items-center justify-end gap-2 text-[#5b73ff]">
              <Upload className="w-4 h-4" />
              <span className="text-xs font-mono">PDF · DOCX · LinkedIn</span>
            </div>
          </div>
        </section>

        {/* Section 2 — Skill Graph */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-lg space-y-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.1em] text-[#a78bfa]">
              02 · GRAPH SYNTHESIS
            </div>
            <h2 className="font-bold text-4xl md:text-6xl tracking-tight leading-none">
              Map the Skill<br />Genome.
            </h2>
            <p className="text-sm md:text-base text-white/40 leading-relaxed max-w-sm">
              Particles arrange into your skill clusters: languages, frameworks, cloud platforms. Your professional identity made visible.
            </p>
            <div className="flex items-center gap-2 text-[#a78bfa]">
              <Zap className="w-4 h-4" />
              <span className="text-xs font-mono">14-Engine Deterministic Scorer</span>
            </div>
          </div>
        </section>

        {/* Section 3 — Market Alignment */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24 justify-end">
          <div className="text-block max-w-lg space-y-6 text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.1em] text-[#00c781]">
              03 · MARKET ALIGNMENT
            </div>
            <h2 className="font-bold text-4xl md:text-6xl tracking-tight leading-none">
              Connect to<br />Targets.
            </h2>
            <p className="text-sm md:text-base text-white/40 leading-relaxed ml-auto max-w-sm">
              Your skill nodes link to live openings across FAANG, unicorns, and emerging startups. Match scores, skill gaps, visa filters — all live.
            </p>
            <div className="flex items-center justify-end gap-2 text-[#00c781]">
              <Target className="w-4 h-4" />
              <span className="text-xs font-mono">500+ companies · Real-time</span>
            </div>
          </div>
        </section>

        {/* Section 4 — CTA */}
        <section className="story-section min-h-screen flex items-center px-6 md:px-24">
          <div className="text-block max-w-lg space-y-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.1em] text-[#ff6b6b]">
              04 · PIPELINE CONTROL
            </div>
            <h2 className="font-bold text-5xl md:text-7xl tracking-tight leading-[1.02]">
              Propel Your<br />Pipeline.
            </h2>
            <p className="text-sm md:text-base text-white/40 leading-relaxed max-w-sm">
              ATS-tailored cover letters, custom interview prep, and a drag-and-drop kanban board — everything in one command centre.
            </p>

            {/* Feature checklist */}
            <div className="space-y-2 pt-2">
              {[
                'AI cover letter in under 5 seconds',
                'Mock interview with company-specific questions',
                'Kanban pipeline with application tracking',
                'Resume bullet-point optimizer',
              ].map((f) => (
                <div key={f} className="flex items-center gap-2.5 text-xs text-white/60">
                  <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#5b73ff] to-[#00c781] flex-shrink-0" />
                  {f}
                </div>
              ))}
            </div>

            <div className="pt-2">
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-2xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={['#5b73ff', '#00c781', '#38bdf8']}
              >
                <button
                  onClick={() => router.push('/dashboard')}
                  className="group inline-flex items-center gap-3 px-8 py-4 rounded-[14px] text-sm font-semibold text-white bg-black/95 hover:bg-black/80 cursor-pointer transition-all active:scale-[0.98]"
                >
                  <BarChart3 className="w-4 h-4 text-[#5b73ff]" />
                  Launch ATLAS Dashboard
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </section>

        {/* Global CSS animations */}
        <style jsx global>{`
          @keyframes spin {
            from { transform: translate(-50%, -50%) rotate(0deg); }
            to   { transform: translate(-50%, -50%) rotate(360deg); }
          }
          @keyframes pulse {
            0%, 100% { opacity: 0.7; transform: translate(-50%, -50%) scale(1); }
            50%       { opacity: 1;   transform: translate(-50%, -50%) scale(1.08); }
          }
        `}</style>

      </div>
    </SmoothScrollProvider>
  )
}
