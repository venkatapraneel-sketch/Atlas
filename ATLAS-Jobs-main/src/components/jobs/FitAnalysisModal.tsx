'use client'

import { useRef, useEffect, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { X, CheckCircle, AlertCircle, RefreshCw, HelpCircle, ArrowUpRight } from 'lucide-react'
import { useAuth } from "@/components/auth/custom-auth"
import { refreshMatch } from '@/lib/api/matches'
import { JobMatch } from '@/types/match'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { ConfidenceBadge } from '../matching/ConfidenceBadge'
import { ExtractionConfidenceCaveat } from '../matching/ExtractionConfidenceCaveat'


// ──────────────────────────────────────────────────────────────────────────────
// MatchScoreRing Component
// ──────────────────────────────────────────────────────────────────────────────

export function MatchScoreRing({ score, size = 56, animate = true }: { score: number; size?: number; animate?: boolean }) {
  const ringRef = useRef<SVGCircleElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  
  const strokeWidth = 3.5
  const radius = (size - strokeWidth - 4) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (score / 100) * circumference
  
  let colorClass = 'stroke-slate-500'
  let textClass = 'text-slate-400'
  
  if (score >= 95) {
    colorClass = 'stroke-[url(#dream-grad)]'
    textClass = 'text-cyan-400 font-extrabold shadow-cyan-500/20'
  } else if (score >= 75) {
    colorClass = 'stroke-[url(#strong-grad)]'
    textClass = 'text-emerald-400 font-bold'
  } else if (score >= 55) {
    colorClass = 'stroke-[url(#good-grad)]'
    textClass = 'text-amber-500 font-bold'
  } else {
    colorClass = 'stroke-slate-600'
    textClass = 'text-slate-500'
  }
  
  const handleMouseEnter = () => {
    if (ringRef.current) {
      gsap.to(ringRef.current, {
        strokeWidth: strokeWidth + 1.5,
        scale: 1.1,
        transformOrigin: '50% 50%',
        duration: 0.4,
        ease: 'elastic.out(1, 0.3)'
      })
    }
    if (textRef.current) {
      gsap.to(textRef.current, { scale: 1.05, duration: 0.3 })
    }
  }
  
  const handleMouseLeave = () => {
    if (ringRef.current) {
      gsap.to(ringRef.current, {
        strokeWidth: strokeWidth,
        scale: 1.0,
        duration: 0.3,
        ease: 'power2.out'
      })
    }
    if (textRef.current) {
      gsap.to(textRef.current, { scale: 1.0, duration: 0.3 })
    }
  }
  
  return (
    <div 
      className="relative flex items-center justify-center cursor-pointer select-none"
      style={{ width: size, height: size }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <svg className="w-full h-full transform -rotate-90">
        <defs>
          <linearGradient id="dream-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
          <linearGradient id="strong-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="good-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-white/[0.05]"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          ref={ringRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className={`${colorClass} transition-all duration-500`}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </svg>
      <div ref={textRef} className={`absolute font-mono ${textClass}`} style={{ fontSize: size < 50 ? '9px' : '11px' }}>
        {Math.round(score)}%
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────────────
// FitAnalysisModal Component
// ──────────────────────────────────────────────────────────────────────────────

interface FitAnalysisModalProps {
  match: JobMatch
  jobTitle: string
  companyName: string
  onClose: () => void
  onRefreshSuccess: (updatedMatch: JobMatch) => void
}

export default function FitAnalysisModal({
  match: initialMatch,
  jobTitle,
  companyName,
  onClose,
  onRefreshSuccess
}: FitAnalysisModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const { getToken } = useAuth()
  
  const [match, setMatch] = useState<JobMatch>(initialMatch)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDesktop = useMediaQuery('(min-width: 768px)')

  // Sync match updates from parent
  useEffect(() => {
    setMatch(initialMatch)
  }, [initialMatch])

  // Lock body scroll while open
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useGSAP(() => {
    // Entrance animations
    gsap.fromTo(overlayRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.3, ease: 'power2.out' }
    )
    if (isDesktop) {
      gsap.fromTo(modalRef.current,
        { scale: 0.95, y: 20, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.4, delay: 0.05, ease: 'back.out(1.15)' }
      )
    } else {
      gsap.fromTo(modalRef.current,
        { y: '100%', opacity: 1 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' }
      )
    }
  }, [isDesktop])

  const handleClose = () => {
    if (isDesktop) {
      gsap.to(modalRef.current, {
        scale: 0.95, y: 15, opacity: 0, duration: 0.2, ease: 'power2.in',
        onComplete: onClose
      })
    } else {
      gsap.to(modalRef.current, {
        y: '100%', duration: 0.3, ease: 'power3.in',
        onComplete: onClose
      })
    }
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.2, ease: 'power2.in' })
  }

  // Swipe-to-dismiss handlers on mobile
  const touchStartY = useRef(0)
  const touchMoveY = useRef(0)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isDesktop) return
    touchStartY.current = e.touches[0].clientY
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isDesktop) return
    const currentY = e.touches[0].clientY
    const deltaY = currentY - touchStartY.current
    if (deltaY > 0 && modalRef.current) {
      gsap.set(modalRef.current, { y: deltaY })
      touchMoveY.current = deltaY
    }
  }

  const handleTouchEnd = () => {
    if (isDesktop) return
    if (touchMoveY.current > 120) {
      handleClose()
    } else if (modalRef.current) {
      gsap.to(modalRef.current, { y: 0, duration: 0.2, ease: 'power2.out' })
    }
    touchStartY.current = 0
    touchMoveY.current = 0
  }

  // Keyboard dismiss
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDesktop])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    setError(null)
    try {
      const token = await getToken()
      const updated = await refreshMatch(token, { jobId: match.jobId, bypassCache: true })
      setMatch(updated)
      onRefreshSuccess(updated)
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Failed to recompute match.')
    } finally {
      setIsRefreshing(false)
    }
  }

  // Breakdown values map
  const breakdown = match.breakdown || {}

  // Match Tier color/name mapping
  const getTierInfo = (score: number) => {
    if (score >= 95) return { name: 'Dream Match', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' }
    if (score >= 85) return { name: 'Excellent Match', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' }
    if (score >= 75) return { name: 'Strong Match', color: 'text-emerald-500 bg-emerald-500/5 border-emerald-500/10' }
    if (score >= 65) return { name: 'Good Match', color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' }
    if (score >= 55) return { name: 'Growth Opportunity', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' }
    if (score >= 45) return { name: 'Stretch Role', color: 'text-red-400 bg-red-500/10 border-red-500/20' }
    return { name: 'Weak Match', color: 'text-slate-400 bg-slate-500/10 border-slate-500/20' }
  }
  const tier = getTierInfo(match.matchScore)

  return (
    <div className={`fixed inset-0 z-50 flex ${isDesktop ? 'items-center justify-center px-4 md:px-6' : 'items-end'}`}>
      {/* Overlay Backdrop */}
      <div 
        ref={overlayRef}
        onClick={handleClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-md cursor-pointer"
      />

      {/* Modal Container */}
      <div 
        ref={modalRef}
        className={isDesktop 
          ? "relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#0a0a0a]/90 border border-white/[0.08] rounded-3xl p-6 md:p-8 shadow-2xl backdrop-blur-2xl text-white flex flex-col gap-6 scrollbar-thin scrollbar-thumb-white/10"
          : "relative w-full max-h-[90dvh] overflow-y-auto bg-[#0a0a0a]/95 border-t border-white/[0.08] rounded-t-3xl shadow-2xl backdrop-blur-2xl text-white flex flex-col gap-6 scrollbar-thin scrollbar-thumb-white/10 mobile-bottom-sheet"
        }
      >
        {/* Sticky Handle for swipe dismiss on mobile */}
        {!isDesktop && (
          <div 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="sticky top-0 bg-[#0a0a0a]/95 pt-3 pb-2 flex justify-center rounded-t-3xl z-20 cursor-grab active:cursor-grabbing"
          >
            <div className="w-10 h-1.5 bg-white/20 rounded-full" />
          </div>
        )}

        {/* Header Block */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.06]">
          <div className="min-w-0">
            <span className="text-[10px] text-white/30 font-mono uppercase tracking-[0.15em] font-bold">
              ATLAS match intelligence
            </span>
            <h2 className="font-display text-2xl font-extrabold text-white truncate leading-snug mt-1">
              {jobTitle}
            </h2>
            <p className="text-sm font-medium text-white/45 capitalize mt-0.5">{companyName}</p>
          </div>
          
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className={`flex items-center justify-center p-2 rounded-xl border border-white/[0.07] bg-white/[0.02] text-white/45 hover:text-white hover:border-white/15 transition-all ${
                isRefreshing ? 'animate-spin' : ''
              }`}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleClose}
              className="flex items-center justify-center p-2 rounded-xl border border-white/[0.07] bg-white/[0.02] text-white/45 hover:text-[#ff4545] hover:border-white/15 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Errors Block */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0 pt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Ring & Overview Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center bg-white/[0.01] border border-white/[0.04] p-5 rounded-2xl">
          <div className="flex flex-col items-center justify-center border-r border-white/[0.05] pr-4 gap-2">
            <MatchScoreRing score={match.matchScore} />
            <div className={`px-2.5 py-1 text-[10px] font-mono font-bold rounded-full border ${tier.color} text-center capitalize`}>
              {tier.name}
            </div>
          </div>
          
          <div className="md:col-span-3 space-y-2.5">
            <div className="flex items-center gap-4 flex-wrap text-xs font-mono text-white/40">
              <div className="flex items-center gap-1.5">
                <span>Confidence:</span>
                <ConfidenceBadge level={match.confidence != null ? (match.confidence >= 85 ? "high" : match.confidence >= 70 ? "medium" : match.confidence >= 50 ? "low" : "estimated") : "estimated"} />
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
              <div>
                Processing Time: <span className="text-white/60">{(match as any).processingTimeMs != null ? `${(match as any).processingTimeMs}ms` : 'N/A'}</span>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
              <div>
                Cache Status: <span className="text-[#5b73ff] capitalize">{(match as any).cacheStatus || 'N/A'}</span>
              </div>
            </div>
            
            <ExtractionConfidenceCaveat extractionConfidence={match.extractionConfidence ?? null} />
            
            <p className="text-sm text-white/70 leading-relaxed font-medium">
              {match.fitExplanation || 'Calculating detailed compatibility explanation...'}
            </p>
          </div>
        </div>

        {/* 2-Column Details: Scorecard & Badges */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Scorecard Breakdown */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
              Scorecard Breakdown
            </h3>
            
            <div className="bg-white/[0.01] border border-white/[0.04] rounded-2xl overflow-hidden divide-y divide-white/[0.04] text-xs font-mono">
              {Object.entries(breakdown).map(([key, val]) => {
                const v = val as number
                if (key === 'Dealbreakers' && v === 0) return null
                const isPositive = v >= 0
                return (
                  <div key={key} className="flex items-center justify-between p-3">
                    <span className="text-white/50">{key} Contribution</span>
                    <span className={v === 0 ? 'text-white/30' : isPositive ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                      {isPositive ? '+' : ''}{v}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Canonical Skills badges comparison */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
              Skills Alignment
            </h3>
            
            <div className="space-y-3.5">
              {match.skillsComparison?.criticalMissing && match.skillsComparison.criticalMissing.length > 0 && (
                <div>
                  <p className="text-[10px] text-red-400 font-mono uppercase tracking-wider mb-2 font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Critical Missing
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {match.skillsComparison.criticalMissing.map(s => (
                      <span key={s} className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-lg border border-red-500/30 bg-red-500/10 text-red-400">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {match.skillsComparison?.missing && match.skillsComparison.missing.length > 0 && (
                <div>
                  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2 font-bold">
                    Missing Required
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {match.skillsComparison.missing.map(s => (
                      <span key={s} className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-lg border border-white/[0.08] bg-white/[0.02] text-white/40">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {match.skillsComparison?.matched && match.skillsComparison.matched.length > 0 && (
                <div>
                  <p className="text-[10px] text-emerald-400 font-mono uppercase tracking-wider mb-2 font-bold">
                    Matched Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {match.skillsComparison.matched.map(s => (
                      <span key={s} className="px-2.5 py-1 text-[10px] font-mono font-bold rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {match.skillsComparison?.transferable && match.skillsComparison.transferable.length > 0 && (
                <div>
                  <p className="text-[10px] text-cyan-400 font-mono uppercase tracking-wider mb-2 font-bold flex items-center gap-1">
                    Transferable Skills
                    <span title="MySQL transfers to requested PostgreSQL"><HelpCircle className="w-3 h-3 text-white/20 hover:text-white/40 cursor-help" /></span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {match.skillsComparison.transferable.map(t => (
                      <span 
                        key={t.requiredSkill} 
                        className="group relative px-2.5 py-1 text-[10px] font-mono font-bold rounded-lg border border-cyan-500/20 bg-cyan-500/10 text-cyan-400 cursor-default"
                      >
                        {t.candidateSkill} → {t.requiredSkill}
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block bg-black text-white text-[9px] px-2 py-1 rounded border border-white/10 whitespace-nowrap shadow-xl z-20">
                          {t.category} Cluster Transfer fit: {(t.transferabilityScore * 100).toFixed(0)}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Meters and Gap Analysis */}
        {match.alignments && (
          <div className="space-y-4 pt-4 border-t border-white/[0.06]">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
              Gap & Metric Analysis
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white/[0.01] border border-white/[0.04] p-5 rounded-2xl text-sm leading-relaxed">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-white/50">Experience Years Fit</span>
                    <span className="text-white/80">{match.alignments.experience.actualYears} yrs / {match.alignments.experience.requiredYears} yrs</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${match.alignments.experience.matched ? 'bg-emerald-400' : 'bg-red-400'}`}
                      style={{ width: `${Math.min(100, (match.alignments.experience.actualYears / (match.alignments.experience.requiredYears || 1)) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-white/40">{match.alignments.experience.details}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-white/50">Project Technical Overlap</span>
                    <span className="text-white/80">{(match.alignments.projects.relevanceScore * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-[#5b73ff]"
                      style={{ width: `${match.alignments.projects.relevanceScore * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-white/40">{match.alignments.projects.details}</p>
                </div>
              </div>

              <div className="space-y-4.5 divide-y divide-white/[0.04]">
                <div className="flex items-start gap-2.5">
                  {match.alignments.education.matched ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h5 className="text-xs font-bold font-mono text-white/60">Education Alignment</h5>
                    <p className="text-[11px] text-white/40 mt-0.5">{match.alignments.education.details}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-3.5">
                  {match.alignments.location.compatible ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h5 className="text-xs font-bold font-mono text-white/60">Location / Attendance</h5>
                    <p className="text-[11px] text-white/40 mt-0.5">{match.alignments.location.details}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Career Alignment Domain list */}
        {match.careerAlignment && match.careerAlignment.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-white/[0.06]">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
              Domain Specialization Fit
            </h3>
            
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
              {match.careerAlignment.slice(0, 5).map(c => (
                <div key={c.path} className="bg-white/[0.01] border border-white/[0.04] p-3.5 rounded-xl flex flex-col gap-1.5 font-mono text-center">
                  <span className="text-[10px] text-white/40 truncate capitalize">{c.path}</span>
                  <span className={`text-sm font-extrabold ${c.score >= 0.8 ? 'text-cyan-400' : c.score >= 0.6 ? 'text-emerald-400' : 'text-white/60'}`}>
                    {(c.score * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
