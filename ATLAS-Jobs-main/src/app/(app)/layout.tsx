'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Upload, Sparkles, LayoutDashboard } from 'lucide-react'
import FloatingDockDemo from '@/components/floating-dock-demo'
import { UserButton, useUser } from '@clerk/nextjs'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { useEffect } from 'react'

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

  const navItems = [
    { href: '/upload', label: 'Upload Resume', icon: Upload },
    { href: '/results', label: 'Matches', icon: Sparkles },
    { href: '/tracker', label: 'Tracker', icon: LayoutDashboard },
  ]

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans antialiased selection:bg-[#5b73ff]/30 selection:text-white">
      {/* Background ambient light */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[350px] bg-[radial-gradient(ellipse_at_top,rgba(91,115,255,0.08),transparent_50%)] pointer-events-none -z-10" />

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#0a0a0a]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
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
            <span className="font-display font-bold text-lg text-white tracking-tight group-hover:text-white/95 transition-colors">
              ATLAS
            </span>
          </Link>

          {/* Center Floating Dock */}
          <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
            <FloatingDockDemo />
          </div>

          {/* User Profile avatar */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <UserButton />
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-white/80 leading-none">
                  {user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Active User"}
                </p>
                <p className="text-[10px] text-white/35 font-mono leading-none mt-1">
                  Premium Member
                </p>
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
