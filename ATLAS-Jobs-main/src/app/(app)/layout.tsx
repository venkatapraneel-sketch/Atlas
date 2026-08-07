'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Upload, Sparkles, LayoutDashboard, ArrowRight } from 'lucide-react'
import FloatingDockDemo from '@/components/floating-dock-demo'
import ThemeToggle from '@/components/ui/ThemeToggle'
import GlassSurface from '@/components/ui/GlassSurface'
import { UserButton, useUser } from "@/components/auth/custom-auth"
import { useMutation, api } from '@/lib/supabase-client'
import { useEffect, useState, useRef } from 'react'
import gsap from 'gsap'
import { NoiseBackground } from '@/components/ui/noise-background'
import { SmoothScrollProvider } from '@/components/ui/SmoothScrollProvider'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useUser()

  const syncClerkUser = useMutation(api.users.syncClerkUser)

  useEffect(() => {
    if (user) {
      syncClerkUser({
        clerkId: user.id,
        email: user.primaryEmailAddress?.emailAddress ?? '',
        name: user.fullName ?? user.username ?? 'Anonymous User',
      }).catch((err) => {
        console.error("Error syncing user with Convex:", err)
      })
    }
  }, [user, syncClerkUser])

  // Creative and Dynamic Page Transition Loader State & Animation
  const [isPageLoading, setIsPageLoading] = useState(false)
  const loadingOverlayRef = useRef<HTMLDivElement>(null)
  const loadingLineRef = useRef<HTMLDivElement>(null)
  const prevPathnameRef = useRef(pathname)

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname
      
      setIsPageLoading(true)
      
      gsap.killTweensOf([loadingOverlayRef.current, loadingLineRef.current])
      
      gsap.fromTo(loadingOverlayRef.current,
        { opacity: 0, scale: 0.97, pointerEvents: 'auto' },
        { 
          opacity: 1, 
          scale: 1, 
          duration: 0.3, 
          ease: 'power2.out',
          onComplete: () => {
            setTimeout(() => {
              gsap.to(loadingOverlayRef.current, {
                opacity: 0,
                scale: 1.03,
                duration: 0.35,
                ease: 'power2.inOut',
                pointerEvents: 'none',
                onComplete: () => setIsPageLoading(false)
              })
            }, 500)
          }
        }
      )

      gsap.fromTo(loadingLineRef.current,
        { width: '0%', opacity: 1 },
        { width: '100%', duration: 0.75, ease: 'power2.inOut' }
      )
    }
  }, [pathname])

  const navItems = [
    { href: '/onboarding', label: 'Onboarding', icon: Upload },
    { href: '/results', label: 'Matches', icon: Sparkles },
    { href: '/tracker', label: 'Tracker', icon: LayoutDashboard },
  ]

  return (
    <SmoothScrollProvider>
    <div className="min-h-screen bg-[#fcfcfc] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white flex flex-col font-sans antialiased selection:bg-[#5b73ff]/30 selection:text-white transition-colors duration-300">
      
      {/* Dynamic Page Transition Loader */}
      <div 
        ref={loadingOverlayRef}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/95 dark:bg-[#0a0a0a]/90 backdrop-blur-xl pointer-events-none opacity-0"
        style={{ willChange: 'opacity, transform' }}
      >
        <div className="absolute w-72 h-72 bg-[#5b73ff]/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="relative flex flex-col items-center gap-4">
          <svg className="w-14 h-14 drop-shadow-[0_0_25px_rgba(91,115,255,0.55)] animate-pulse" viewBox="0 0 100 100" fill="none">
            <defs>
              <linearGradient id="loader-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5b73ff" />
                <stop offset="100%" stopColor="#00c781" />
              </linearGradient>
            </defs>
            <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#loader-grad)" />
            <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#loader-grad)" />
          </svg>
          <span className="font-display font-extrabold text-[10px] text-slate-500 dark:text-white/50 tracking-[0.25em] uppercase font-mono animate-pulse">
            ATLAS CONNECTING
          </span>
          <div className="w-32 h-[1px] bg-slate-200 dark:bg-white/5 rounded-full overflow-hidden mt-1 relative">
            <div 
              ref={loadingLineRef}
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-[#5b73ff] to-[#00c781] rounded-full"
            />
          </div>
        </div>
      </div>

      {/* ── Premium Ambient Background System ── */}
      {/* Grain noise overlay — breaks digital flatness */}
      <div 
        className="fixed inset-0 pointer-events-none -z-10 opacity-[0.025] dark:opacity-[0.035]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '128px 128px',
        }}
      />

      {/* Dynamic page-specific background glows config */}
      {(() => {
        const getPageColors = (path: string) => {
          if (path.includes('/results')) {
            return {
              glow1: 'rgba(16,185,129,0.06)', // Emerald
              glow2: 'rgba(6,182,212,0.05)',  // Cyan
              glow3: 'rgba(59,130,246,0.04)',  // Blue
              topGlow: 'radial-gradient(ellipse_at_top, rgba(16,185,129,0.09) 0%, transparent 60%)',
              topGlowDark: 'radial-gradient(ellipse_at_top, rgba(16,185,129,0.05) 0%, transparent 55%)'
            }
          }
          if (path.includes('/tracker')) {
            return {
              glow1: 'rgba(56,189,248,0.07)',  // Sky
              glow2: 'rgba(99,102,241,0.05)',  // Indigo
              glow3: 'rgba(167,139,250,0.04)', // Purple
              topGlow: 'radial-gradient(ellipse_at_top, rgba(56,189,248,0.09) 0%, transparent 60%)',
              topGlowDark: 'radial-gradient(ellipse_at_top, rgba(56,189,248,0.05) 0%, transparent 55%)'
            }
          }
          if (path.includes('/profile') || path.includes('/resume-builder')) {
            return {
              glow1: 'rgba(167,139,250,0.07)', // Purple
              glow2: 'rgba(244,63,94,0.04)',   // Rose
              glow3: 'rgba(99,102,241,0.04)',  // Indigo
              topGlow: 'radial-gradient(ellipse_at_top, rgba(167,139,250,0.09) 0%, transparent 60%)',
              topGlowDark: 'radial-gradient(ellipse_at_top, rgba(167,139,250,0.05) 0%, transparent 55%)'
            }
          }
          if (path.includes('/onboarding') || path.includes('/upload')) {
            return {
              glow1: 'rgba(249,115,22,0.06)',  // Orange
              glow2: 'rgba(167,139,250,0.05)', // Purple
              glow3: 'rgba(59,130,246,0.04)',  // Blue
              topGlow: 'radial-gradient(ellipse_at_top, rgba(249,115,22,0.08) 0%, transparent 60%)',
              topGlowDark: 'radial-gradient(ellipse_at_top, rgba(249,115,22,0.04) 0%, transparent 55%)'
            }
          }
          // Default Dashboard / fallback
          return {
            glow1: 'rgba(91,115,255,0.06)',  // Brand blue
            glow2: 'rgba(0,199,129,0.04)',  // Brand green
            glow3: 'rgba(56,189,248,0.03)',  // Sky
            topGlow: 'radial-gradient(ellipse_at_top, rgba(91,115,255,0.09) 0%, transparent 60%)',
            topGlowDark: 'radial-gradient(ellipse_at_top, rgba(91,115,255,0.05) 0%, transparent 55%)'
          }
        }

        const colors = getPageColors(pathname)

        return (
          <>
            {/* Animated mesh gradient blobs — slow-drifting ambient color */}
            <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
              <div 
                className="absolute rounded-full blur-[120px] animate-pulse"
                style={{
                  width: '500px',
                  height: '500px',
                  top: '-5%',
                  left: '15%',
                  background: `radial-gradient(circle, ${colors.glow1} 0%, transparent 70%)`,
                  animation: 'meshDrift1 25s ease-in-out infinite',
                }}
              />
              <div 
                className="absolute rounded-full blur-[140px]"
                style={{
                  width: '450px',
                  height: '450px',
                  bottom: '10%',
                  right: '10%',
                  background: `radial-gradient(circle, ${colors.glow2} 0%, transparent 70%)`,
                  animation: 'meshDrift2 30s ease-in-out infinite',
                }}
              />
              <div 
                className="absolute rounded-full blur-[100px]"
                style={{
                  width: '350px',
                  height: '350px',
                  top: '40%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: `radial-gradient(circle, ${colors.glow3} 0%, transparent 70%)`,
                  animation: 'meshDrift3 20s ease-in-out infinite',
                }}
              />
            </div>

            {/* Enhanced top-edge gradient fade */}
            <div 
              className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[450px] pointer-events-none -z-10 transition-all duration-500" 
              style={{
                background: `var(--theme-is-dark, true) ? ${colors.topGlowDark} : ${colors.topGlow}`
              }}
            />
          </>
        )
      })()}

      {/* Mesh drift keyframes */}
      <style>{`
        @keyframes meshDrift1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, 20px) scale(1.05); }
          66% { transform: translate(-20px, -10px) scale(0.95); }
        }
        @keyframes meshDrift2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(-25px, -15px) scale(1.08); }
          66% { transform: translate(15px, 25px) scale(0.92); }
        }
        @keyframes meshDrift3 {
          0%, 100% { transform: translateX(-50%) translate(0, 0) scale(1); }
          50% { transform: translateX(-50%) translate(10px, -20px) scale(1.1); }
        }
      `}</style>

      {/* ── Independent Floating Header ── */}
      <header className="sticky top-4 sm:top-6 left-0 w-full z-50 px-6 sm:px-10 pointer-events-none bg-transparent border-none">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between relative">
          
          {/* Element 1: Logo (Top-Left) — Floating directly on page with generous breathing room */}
          <Link 
            href="/" 
            className="pointer-events-auto flex items-center gap-2.5 group select-none transition-transform duration-300 hover:scale-[1.02]"
          >
            <svg className="w-8 h-8 drop-shadow-[0_4px_12px_rgba(91,115,255,0.3)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="logo-grad-app-layout" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#5b73ff" />
                  <stop offset="100%" stopColor="#00c781" />
                </linearGradient>
              </defs>
              <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-app-layout)" />
              <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-app-layout)" />
              <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-app-layout)" />
            </svg>
            <span className="font-display font-extrabold text-lg sm:text-xl text-neutral-900 dark:text-white tracking-tight drop-shadow-sm transition-colors">
              ATLAS
            </span>
          </Link>

          {/* Element 2: Center Nav Icons — Compact Floating Glass Dock */}
          <div className="pointer-events-auto hidden lg:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
            <FloatingDockDemo />
          </div>

          {/* Element 3: Right Actions — Standalone items beside each other with NO outer enclosing shape */}
          <div className="pointer-events-auto flex items-center gap-3 sm:gap-4">
            <ThemeToggle />
            <NoiseBackground
              containerClassName="w-fit p-[1.5px] rounded-full bg-transparent dark:bg-transparent shadow-none dark:shadow-none hidden sm:block"
              gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
            >
              <button
                onClick={() => router.push("/how-it-works")}
                className="group flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold
                           text-white bg-black/90 hover:bg-black cursor-pointer transition-all active:scale-[0.98] shadow-md"
              >
                How It Works <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </NoiseBackground>
            <div className="flex items-center gap-2.5">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: 'w-8 h-8 border border-white/20 hover:scale-105 transition-transform duration-200 shadow-md',
                  },
                }}
              />
              <div className="hidden lg:block text-left">
                <p className="text-xs font-semibold text-neutral-800 dark:text-white/80 leading-none transition-colors">
                  {user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Active User"}
                </p>
                <p className="text-[10px] text-neutral-400 dark:text-white/35 font-mono leading-none mt-1 transition-colors">
                  Premium Member
                </p>
              </div>
            </div>
          </div>

        </div>
      </header>

      {/* Mobile Floating Dock Navigation - Fixed Bottom Right */}
      <div className="md:hidden fixed bottom-6 right-6 z-50">
        <FloatingDockDemo />
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-10 relative">
        {children}
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-neutral-200 dark:border-white/[0.04] bg-neutral-50 dark:bg-[#0c0c0c]/30 py-6 mt-auto transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-neutral-400 dark:text-white/20 font-mono transition-colors">
          <p>© {new Date().getFullYear()} ATLAS. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Documentation</a>
          </div>
        </div>
      </footer>
    </div>
    </SmoothScrollProvider>
  )
}
