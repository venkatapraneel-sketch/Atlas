'use client'

import { useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Zap, Bookmark, ExternalLink, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { MatchScoreRing } from '@/components/ui/MatchScoreRing'
import { TierBadge, DifficultyBadge, LocationBadge, ATSBadge } from '@/components/ui/Badges'
import type { MatchResult } from '@/lib/types'

interface JobCardProps {
  match: MatchResult
  index: number
  onApply: (match: MatchResult) => void
  onSave:  (match: MatchResult) => void
  applied: boolean
  saved:   boolean
}

export function JobCard({ match, index, onApply, onSave, applied, saved }: JobCardProps) {
  const ref       = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const score     = Math.round(match.matchScore * 100)
  const { job }   = match

  // Entrance stagger (driven by parent)
  useGSAP(() => {
    gsap.fromTo(ref.current,
      { y: 40, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, delay: index * 0.07, ease: 'power3.out' }
    )
  }, [])

  // 3D tilt on mouse move
  const handleMouseMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const rect  = el.getBoundingClientRect()
    const cx    = rect.left + rect.width  / 2
    const cy    = rect.top  + rect.height / 2
    const rx    = ((e.clientY - cy) / rect.height) * -5
    const ry    = ((e.clientX - cx) / rect.width)  *  5
    gsap.to(el, { rotateX: rx, rotateY: ry, duration: 0.3, ease: 'power2.out',
                   transformPerspective: 1000 })
  }

  const handleMouseLeave = () => {
    gsap.to(ref.current, { rotateX: 0, rotateY: 0, duration: 0.5, ease: 'power3.out' })
  }

  return (
    <div
      ref={ref}
      className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl overflow-hidden
                 hover:border-white/[0.1] transition-colors group"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
    >
      <div className="p-5">
        <div className="flex items-start gap-4">

          {/* Rank */}
          <div className="flex-shrink-0 w-8 text-center pt-1">
            <span className="font-display font-black text-xl text-white/10">
              {match.overallRank}
            </span>
          </div>

          {/* Logo */}
          <div className="flex-shrink-0 flex flex-col items-center gap-1.5 pt-1">
            <div className="w-10 h-10 bg-white/[0.04] rounded-xl border border-white/[0.06]
                            flex items-center justify-center">
              <span className="font-mono text-xs text-white/30">
                {job.company.name.slice(0, 2).toUpperCase()}
              </span>
            </div>
            <ATSBadge platform={job.company.atsPlatform} />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Title + company */}
            <div className="flex items-start gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-base font-semibold text-white leading-tight truncate">
                  {job.title}
                </h3>
                <p className="text-sm text-white/40 mt-0.5">{job.company.name}</p>
              </div>
            </div>

            {/* Badges */}
            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              <TierBadge tier={job.company.tier} />
              <LocationBadge type={job.locationType} />
              {job.location && (
                <span className="text-[10px] text-white/25 font-mono">{job.location}</span>
              )}
              <DifficultyBadge difficulty={match.difficulty} />
            </div>

            {/* Fit reasons */}
            <div className="space-y-1 mb-3">
              {match.fitReasons.slice(0, expanded ? undefined : 2).map((r, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <CheckCircle className="w-3 h-3 text-[#00c781] mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-white/50 leading-relaxed">{r}</p>
                </div>
              ))}
            </div>

            {/* Missing skills */}
            {match.missingSkills.length > 0 && (
              <div className="flex items-start gap-1.5 mb-3">
                <span className="text-xs text-[#ff9500] mt-0.5 flex-shrink-0 font-mono">✗</span>
                <p className="text-xs text-white/30">
                  Missing: {match.missingSkills.join(', ')}
                </p>
              </div>
            )}

            {/* Expand toggle */}
            {(match.fitReasons.length > 2 || job.description) && (
              <button
                onClick={() => setExpanded(p => !p)}
                className="flex items-center gap-1 text-[10px] text-white/25 hover:text-white/50
                           transition-colors mt-1 font-mono"
              >
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}

            {/* Expanded description */}
            {expanded && job.description && (
              <p className="text-xs text-white/30 mt-3 leading-relaxed line-clamp-4">
                {job.description}
              </p>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 mt-4">
              {applied ? (
                <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs
                                font-medium text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/20">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Applied
                </div>
              ) : (
                <button
                  onClick={() => onApply(match)}
                  data-cursor="apply"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs
                             font-semibold text-white transition-all
                             hover:opacity-90 active:scale-[0.97]"
                  style={{
                    background: '#5b73ff',
                    boxShadow: '0 0 16px rgba(91,115,255,0.3)',
                  }}
                >
                  <Zap className="w-3.5 h-3.5" />
                  One Click Apply
                </button>
              )}

              <button
                onClick={() => onSave(match)}
                className={`p-2 rounded-xl border transition-all ${
                  saved
                    ? 'border-[#f59e0b]/30 text-[#f59e0b] bg-[#f59e0b]/10'
                    : 'border-white/[0.07] text-white/30 hover:text-white/60 hover:border-white/20'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
              </button>

              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl border border-white/[0.07] text-white/30
                           hover:text-white/60 hover:border-white/20 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Score ring */}
          <div className="flex-shrink-0 pt-1">
            <MatchScoreRing score={score} size={68} animate={index < 10} />
          </div>
        </div>
      </div>
    </div>
  )
}
