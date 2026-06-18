'use client'

import { useEffect, useState } from 'react'

export default function Loading() {
  const [loadingText, setLoadingText] = useState('Initializing ATLAS engine...')
  const [dots, setDots] = useState('.')

  const loadingMessages = [
    'Initializing ATLAS matching coordinator...',
    'Loading candidate intelligence database...',
    'Synchronizing jobs and validation pipeline...',
    'Analyzing taxonomy synonyms and categories...',
    'Calibrating 14 deterministic scoring models...',
    'Fetching premium metrics and matching scores...',
    'Optimizing real-time career recommendations...'
  ]

  useEffect(() => {
    let msgIndex = 0
    const textInterval = setInterval(() => {
      msgIndex = (msgIndex + 1) % loadingMessages.length
      setLoadingText(loadingMessages[msgIndex])
    }, 2500)

    const dotInterval = setInterval(() => {
      setDots(prev => (prev.length >= 3 ? '.' : prev + '.'))
    }, 500)

    return () => {
      clearInterval(textInterval)
      clearInterval(dotInterval)
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0a0a] backdrop-blur-xl select-none">
      {/* Dynamic ambient grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none opacity-50" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-radial-gradient from-[#5b73ff]/10 to-transparent blur-3xl pointer-events-none animate-pulse animate-duration-1000" style={{ background: 'radial-gradient(circle, rgba(91,115,255,0.06) 0%, transparent 70%)' }} />
      
      {/* Scanner Animation Ring */}
      <div className="relative w-36 h-36 flex items-center justify-center mb-8">
        {/* Glowing border ring */}
        <div className="absolute inset-0 border border-white/[0.03] rounded-full" />
        <div className="absolute inset-2 border border-dashed border-white/[0.05] rounded-full animate-spin" style={{ animationDuration: '40s' }} />
        
        {/* Brand rotating laser beams */}
        <div className="absolute inset-0 border-2 border-transparent border-t-[#5b73ff] border-r-[#00c781] rounded-full animate-spin" style={{ animationDuration: '1.5s' }} />
        
        {/* Inner pulsing circle */}
        <div className="absolute inset-6 bg-gradient-to-tr from-[#5b73ff]/10 to-[#00c781]/10 rounded-full animate-ping opacity-30" style={{ animationDuration: '2.5s' }} />
        
        {/* Glowing Center Logo Icon */}
        <div className="relative w-16 h-16 flex items-center justify-center bg-[#0e0e0e]/80 border border-white/[0.08] rounded-full shadow-inner backdrop-blur-lg">
          <svg className="w-8 h-8 drop-shadow-[0_0_12px_rgba(91,115,255,0.4)]" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="loader-logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5b73ff" />
                <stop offset="100%" stopColor="#00c781" />
              </linearGradient>
            </defs>
            <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#loader-logo-grad)" />
            <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#loader-logo-grad)" />
            <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#loader-logo-grad)" />
          </svg>
        </div>
      </div>

      {/* Loading descriptive status */}
      <div className="flex flex-col items-center gap-2 max-w-sm px-6 text-center">
        <h3 className="font-display font-bold text-xs tracking-[0.25em] text-white/40 uppercase font-mono animate-pulse">
          ATLAS Connect
        </h3>
        <p className="text-[11px] text-white/70 font-mono min-h-[16px] transition-all duration-300">
          {loadingText}{dots}
        </p>
        
        {/* Modern progress indicator bar */}
        <div className="w-48 h-[1px] bg-white/5 rounded-full overflow-hidden mt-3 relative">
          <div className="animate-progress-bar left-0 top-0 w-24 bg-gradient-to-r from-[#5b73ff] to-[#00c781]" />
        </div>
      </div>
    </div>
  )
}
