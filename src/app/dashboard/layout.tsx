'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Upload, Sparkles, LayoutDashboard } from 'lucide-react'
import FloatingDockDemo from '@/components/floating-dock-demo'
import ThemeToggle from '@/components/ui/ThemeToggle'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  const navItems = [
    { href: '/dashboard/upload', label: 'Upload Resume', icon: Upload },
    { href: '/dashboard/results', label: 'Matches', icon: Sparkles },
    { href: '/dashboard/tracker', label: 'Tracker', icon: LayoutDashboard },
  ]

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0a0a0a] text-neutral-900 dark:text-white flex flex-col font-sans antialiased selection:bg-[#5b73ff]/30 transition-colors duration-300">
      {/* Background ambient light */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[350px] bg-[radial-gradient(ellipse_at_top,rgba(91,115,255,0.08),transparent_50%)] pointer-events-none -z-10" />

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-neutral-200 dark:border-white/[0.06] bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-md transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
          {/* Logo */}
          <Link href="/dashboard/results" className="flex items-center gap-2 group">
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
            <span className="font-display font-bold text-lg text-neutral-900 dark:text-white tracking-tight group-hover:text-neutral-900/95 dark:group-hover:text-white/95 transition-colors">
              ATLAS
            </span>
          </Link>

          {/* Center Floating Dock */}
          <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
            <FloatingDockDemo />
          </div>

          {/* User profile */}
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-neutral-200 dark:bg-white/[0.03] border border-neutral-300 dark:border-white/[0.08] flex items-center justify-center">
                <span className="font-mono text-xs text-neutral-600 dark:text-white/60 font-semibold">AM</span>
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-neutral-800 dark:text-white/80 leading-none">Alex Mercer</p>
                <p className="text-[10px] text-neutral-500 dark:text-white/35 font-mono leading-none mt-1">Premium Member</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 relative">
        {children}
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-white/[0.04] bg-[#0c0c0c]/30 py-6 mt-auto">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-white/20 font-mono">
          <p>© {new Date().getFullYear()} ATLAS. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-white/45 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-white/45 transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-white/45 transition-colors">Documentation</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
