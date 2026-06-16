'use client'

import { useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Bookmark, ExternalLink, ChevronDown, ChevronUp, Calendar, MapPin, DollarSign } from 'lucide-react'
import { LocationBadge, ATSBadge } from '@/components/ui/Badges'
import { MatchScoreRing } from './FitAnalysisModal'
import FitAnalysisModal from './FitAnalysisModal'
import { JobMatch } from '@/types/match'

interface JobCardProps {
  job: {
    _id: string
    title: string
    company: string
    location: string
    url: string
    description: string
    datePosted: number
    remoteStatus?: string
    experienceLevel?: string
    employmentType?: string
    atsPlatform?: string
    salary?: {
      min?: number
      max?: number
      currency?: string
      interval?: string
    }
  }
  index: number
  onSave: (jobId: string) => void
  saved: boolean
  match?: JobMatch
  onMatchUpdate?: (updatedMatch: JobMatch) => void
  theme?: 'light' | 'dark'
}

export function JobCard({ job, index, onSave, saved, match: initialMatch, onMatchUpdate, theme = 'dark' }: JobCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [localMatch, setLocalMatch] = useState<JobMatch | undefined>(initialMatch)

  // Sync match updates
  useGSAP(() => {
    setLocalMatch(initialMatch)
  }, [initialMatch])

  // Entrance stagger
  useGSAP(() => {
    gsap.fromTo(ref.current,
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, delay: Math.min(index * 0.05, 0.5), ease: 'power3.out' }
    )
  }, [])

  // 3D tilt hover effect
  const handleMouseMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const rx = ((e.clientY - cy) / rect.height) * -3
    const ry = ((e.clientX - cx) / rect.width) * 3
    gsap.to(el, { 
      rotateX: rx, 
      rotateY: ry, 
      duration: 0.3, 
      ease: 'power2.out',
      transformPerspective: 1000 
    })
  }

  const handleMouseLeave = () => {
    gsap.to(ref.current, { rotateX: 0, rotateY: 0, duration: 0.5, ease: 'power3.out' })
  }

  // Format Salary string
  const formatSalary = () => {
    if (!job.salary) return null
    const { min, max, currency, interval } = job.salary
    const currSym = currency === 'USD' ? '$' : (currency || '')
    const formatNum = (num: number) => num >= 1000 ? `${num / 1000}k` : num.toString()
    
    if (min !== undefined && max !== undefined) {
      if (min === max) {
        return `${currSym}${formatNum(min)} / ${interval || 'yr'}`
      }
      return `${currSym}${formatNum(min)} - ${currSym}${formatNum(max)} / ${interval || 'yr'}`
    }
    return null
  }

  const formattedDate = new Date(job.datePosted * 1000).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

  // Normalize location type for LocationBadge
  const locationType = (job.remoteStatus || 'unknown') as any

  return (
    <div
      ref={ref}
      className={`rounded-2xl overflow-hidden transition-all duration-300 group ${
        theme === 'light'
          ? 'bg-white border border-slate-200 hover:border-slate-300 shadow-sm hover:shadow'
          : 'bg-[#0f0f0f] border border-white/[0.06] hover:border-white/[0.12] hover:bg-[#121212]'
      }`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          
          {/* Logo Placeholder */}
          <div className="flex-shrink-0 flex flex-col items-center gap-2 pt-1">
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors ${
              theme === 'light'
                ? 'bg-slate-50 border-slate-200'
                : 'bg-white/[0.03] border-white/[0.06] group-hover:border-white/10'
            }`}>
              <span className={`font-mono text-sm font-bold ${theme === 'light' ? 'text-slate-400' : 'text-white/55'}`}>
                {job.company.slice(0, 2).toUpperCase()}
              </span>
            </div>
            {job.atsPlatform && job.atsPlatform !== 'other' && (
              <ATSBadge platform={job.atsPlatform} />
            )}
          </div>

          {/* Job Details Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4 mb-1.5">
              <div className="min-w-0 flex-1">
                <h3 className={`font-display text-lg font-bold leading-snug truncate group-hover:text-[#5b73ff] transition-colors ${
                  theme === 'light' ? 'text-slate-800' : 'text-white'
                }`}>
                  {job.title}
                </h3>
                <p className={`text-sm font-medium capitalize mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-white/55'}`}>{job.company}</p>
              </div>

              {/* Match Score Indicator Ring */}
              {localMatch && (
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <MatchScoreRing score={localMatch.matchScore} />
                  <span className={`text-[9px] font-mono ${theme === 'light' ? 'text-slate-400' : 'text-white/40'}`}>Match Fit</span>
                </div>
              )}
            </div>

            {/* Faceted Detail Tags */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <LocationBadge type={locationType} />
              
              {job.location && (
                <div className={`flex items-center gap-1 text-[10px] font-mono ${theme === 'light' ? 'text-slate-400' : 'text-white/35'}`}>
                  <MapPin className={`w-3 h-3 ${theme === 'light' ? 'text-slate-300' : 'text-white/20'}`} />
                  <span>{job.location}</span>
                </div>
              )}
              
              {job.employmentType && (
                <span className={`px-2 py-0.5 rounded-md text-[9px] font-mono border capitalize ${
                  theme === 'light'
                    ? 'border-slate-200 bg-slate-50 text-slate-500'
                    : 'border-white/[0.06] bg-white/[0.02] text-white/40'
                }`}>
                  {job.employmentType}
                </span>
              )}

              {job.experienceLevel && (
                <span className={`px-2 py-0.5 rounded-md text-[9px] font-mono border capitalize ${
                  theme === 'light'
                    ? 'border-slate-200 bg-slate-50 text-slate-500'
                    : 'border-white/[0.06] bg-white/[0.02] text-white/40'
                }`}>
                  {job.experienceLevel}
                </span>
              )}

              {job.salary && (
                <div className="flex items-center gap-1 text-[10px] text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-md border border-[#00c781]/20">
                  <DollarSign className="w-3 h-3" />
                  <span>{formatSalary()}</span>
                </div>
              )}

              {localMatch && (
                <span className="px-2 py-0.5 rounded-md text-[9px] font-mono border border-[#5b73ff]/20 bg-[#5b73ff]/5 text-[#5b73ff] capitalize">
                  {localMatch.difficulty.replace('_', ' ')} Difficulty
                </span>
              )}
            </div>

            {/* Main Action Links */}
            <div className={`flex items-center gap-3 pt-1 border-t mt-4 ${theme === 'light' ? 'border-slate-100' : 'border-white/[0.04]'}`}>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.97]"
                style={{
                  background: '#5b73ff',
                  boxShadow: '0 0 16px rgba(91,115,255,0.25)',
                }}
              >
                Apply Direct
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                onClick={() => onSave(job._id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                  saved
                    ? 'border-[#f59e0b]/30 text-[#f59e0b] bg-[#f59e0b]/10 hover:border-[#f59e0b]/40'
                    : theme === 'light'
                      ? 'border-slate-200 text-slate-500 bg-white hover:text-slate-700 hover:bg-slate-50'
                      : 'border-white/[0.07] text-white/35 hover:text-white/60 hover:border-white/15 bg-white/[0.01]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                {saved ? 'Saved' : 'Save'}
              </button>

              {localMatch && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-[#00c781]/30 text-[#00c781] bg-[#00c781]/5 hover:bg-[#00c781]/10 hover:border-[#00c781]/50 transition-all active:scale-[0.97]"
                >
                  View Fit Analysis
                </button>
              )}

              <button
                onClick={() => setExpanded(p => !p)}
                className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs border transition-all ml-auto font-mono ${
                  theme === 'light'
                    ? 'text-slate-400 border-slate-200 bg-white hover:text-slate-600 hover:bg-slate-50'
                    : 'text-white/35 border-white/[0.07] bg-white/[0.01] hover:text-white/60 hover:border-white/15'
                }`}
              >
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {expanded ? 'Hide Details' : 'View Details'}
              </button>
            </div>

            {/* Description expand view */}
            {expanded && (
              <div className={`mt-4 pt-4 border-t animate-fadeIn ${theme === 'light' ? 'border-slate-100' : 'border-white/[0.04]'}`}>
                <h4 className={`text-[10px] font-mono uppercase tracking-[0.12em] mb-2 ${theme === 'light' ? 'text-slate-400' : 'text-white/25'}`}>
                  Job Description Summary
                </h4>
                <p className={`text-xs leading-relaxed p-4 rounded-xl border ${
                  theme === 'light'
                    ? 'bg-slate-50 border-slate-100 text-slate-600'
                    : 'bg-white/[0.01] border-white/[0.04] text-white/45'
                }`}>
                  {job.description}
                </p>
                
                <div className={`flex items-center gap-2 text-[10px] font-mono mt-3 ${theme === 'light' ? 'text-slate-400' : 'text-white/25'}`}>
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Posted on: {formattedDate}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isModalOpen && localMatch && (
        <FitAnalysisModal
          match={localMatch}
          jobTitle={job.title}
          companyName={job.company}
          onClose={() => setIsModalOpen(false)}
          onRefreshSuccess={(updated) => {
            setLocalMatch(updated)
            if (onMatchUpdate) onMatchUpdate(updated)
          }}
        />
      )}
    </div>
  )
}
