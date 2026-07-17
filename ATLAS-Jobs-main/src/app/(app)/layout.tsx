'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Upload, Sparkles, LayoutDashboard } from 'lucide-react'
import FloatingDockDemo from '@/components/floating-dock-demo'
import ThemeToggle from '@/components/ui/ThemeToggle'
import GlassSurface from '@/components/ui/GlassSurface'
import { UserButton, useUser } from "@/components/auth/custom-auth"
import { useMutation } from '@/lib/convex-supabase-mock'
import { api } from '../../../convex/_generated/api'
import { useEffect, useState, useRef } from 'react'
import gsap from 'gsap'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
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
        { opacity: 0, scale: 0.98, pointerEvents: 'auto' },
        { 
          opacity: 1, 
          scale: 1, 
          duration: 0.2, 
          ease: 'power2.out',
          onComplete: () => {
            setTimeout(() => {
              gsap.to(loadingOverlayRef.current, {
                opacity: 0,
                scale: 1.02,
                duration: 0.25,
                ease: 'power2.inOut',
                pointerEvents: 'none',
                onComplete: () => setIsPageLoading(false)
              })
            }, 350)
          }
        }
      )

      gsap.fromTo(loadingLineRef.current,
        { width: '0%', opacity: 1 },
        { width: '100%', duration: 0.5, ease: 'power2.out' }
      )
    }
  }, [pathname])

  const navItems = [
    { href: '/onboarding', label: 'Onboarding', icon: Upload },
    { href: '/results', label: 'Matches', icon: Sparkles },
    { href: '/tracker', label: 'Tracker', icon: LayoutDashboard },
  ]

  return (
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

      {/* Premium Apple-style Glassmorphism Ambient Blobs */}
      <div className="absolute top-[-100px] left-[15%] w-[600px] h-[400px] rounded-full bg-gradient-to-tr from-[#5b73ff]/15 to-[#00c781]/15 blur-[120px] pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '10s' }} />
      <div className="absolute top-[-50px] right-[15%] w-[500px] h-[350px] rounded-full bg-gradient-to-br from-[#00c781]/15 to-purple-500/15 blur-[100px] pointer-events-none -z-10 animate-pulse" style={{ animationDuration: '15s' }} />

      {/* Top Navbar in Apple-style Glassmorphism */}
      <div className="sticky top-4 z-40 w-[calc(100%-2rem)] max-w-7xl mx-auto px-2">
        <GlassSurface
          width="100%"
          height="auto"
          borderRadius={16}
          borderWidth={0.05}
          brightness={60}
          opacity={0.85}
          blur={10}
          backgroundOpacity={0.06}
          saturation={1.25}
          className="w-full shadow-[2px_2px_8px_rgba(0,0,0,0.05)] dark:shadow-[2px_2px_16px_rgba(0,0,0,0.4)] transition-all duration-300 hover:bg-white/20 dark:hover:bg-white/[0.08]"
        >
          <header className="w-full flex items-center justify-between px-6 h-16 relative">
            {/* Logo */}
            <Link href="/results" className="flex items-center gap-2 group">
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
              <span className="font-display font-bold text-lg text-neutral-900 dark:text-white tracking-tight group-hover:opacity-90 transition-colors">
                ATLAS
              </span>
            </Link>

            {/* Center Floating Dock */}
            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
              <FloatingDockDemo />
            </div>

            {/* User Profile avatar & Theme Toggle */}
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <div className="flex items-center gap-2">
                <UserButton />
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-neutral-800 dark:text-white/80 leading-none transition-colors">
                    {user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "User"}
                  </p>
                  <p className="text-[10px] text-neutral-400 dark:text-white/35 font-mono leading-none mt-1 transition-colors">
                    Premium Member
                  </p>
                </div>
              </div>
            </div>
          </header>
        </GlassSurface>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 relative">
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
  )
}
