'use client'

import React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Upload, Sparkles, Briefcase, Activity, User } from 'lucide-react'

const TABS = [
  { href: '/onboarding', label: 'Upload', icon: Upload },
  { href: '/results', label: 'Matches', icon: Sparkles },
  { href: '/career', label: 'Career', icon: Briefcase },
  { href: '/tracker', label: 'Tracker', icon: Activity },
  { href: '/profile', label: 'Profile', icon: User },
] as const

export function BottomTabBar() {
  const pathname = usePathname()
  const router = useRouter()

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0a0a0a]/90 backdrop-blur-xl border-t border-white/[0.06]
                 flex justify-around items-center h-16 bottom-nav shadow-[0_-10px_30px_rgba(0,0,0,0.8)]"
      aria-label="Primary Mobile Navigation"
    >
      {TABS.map((tab) => {
        const isActive = pathname.startsWith(tab.href)
        const Icon = tab.icon
        return (
          <button
            key={tab.href}
            onClick={() => router.push(tab.href)}
            aria-current={isActive ? 'page' : undefined}
            className="flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[44px] px-2 relative group"
          >
            {isActive && (
              <span className="absolute top-0 w-8 h-[2px] bg-gradient-to-r from-[#5b73ff] to-[#00c781] rounded-full" />
            )}
            <Icon 
              className={`w-5 h-5 transition-transform duration-250 ${
                isActive 
                  ? 'text-[#5b73ff] scale-110 drop-shadow-[0_0_8px_rgba(91,115,255,0.4)]' 
                  : 'text-white/40 group-hover:text-white/70'
              }`} 
            />
            <span 
              className={`text-[9px] mt-1 font-mono tracking-wider transition-colors duration-250 ${
                isActive ? 'text-white font-bold' : 'text-white/35 group-hover:text-white/60'
              }`}
            >
              {tab.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
