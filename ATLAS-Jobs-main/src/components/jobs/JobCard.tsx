'use client'

import { useRef, useState, useEffect } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Bookmark, ExternalLink, ChevronDown, ChevronUp, Calendar, MapPin, DollarSign, Sparkles, Loader2, AlertCircle, CheckCircle, Zap } from 'lucide-react'
import { LocationBadge, ATSBadge } from '@/components/ui/Badges'
import { MatchScoreRing } from './FitAnalysisModal'
import FitAnalysisModal from './FitAnalysisModal'
import { MatchQualityIndicators } from './MatchQualityIndicators'
import { ExtractionConfidenceCaveat } from '../matching/ExtractionConfidenceCaveat'
import { JobMatch } from '@/types/match'
import { useAuth } from "@/components/auth/custom-auth"
import { useQuery, useMutation, api } from '@/lib/supabase-client'
import { fetchWithAuth } from '@/lib/api/client'
import { trackApplication } from '@/lib/api/applications'

function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<\/(p|div|li|h[1-6]|tr|br\s*\/?)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatJobDescription(description: string): { summary: string; bullets: string[] } {
  if (!description) return { summary: '', bullets: [] };
  
  const cleaned = stripHtml(description);

  // Split by typical bullet list indicators
  const lines = cleaned.split(/\n+|\*|•|–|—/).map(l => l.trim()).filter(Boolean);
  
  if (lines.length > 2) {
    const summary = lines[0];
    const bullets = lines.slice(1, 6); // Top 5 points
    return { summary, bullets };
  }

  // Fallback to sentence split
  const sentences = cleaned.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
  if (sentences.length > 3) {
    const summary = sentences.slice(0, 3).join('. ') + '.';
    const bullets = sentences.slice(3, 7).map(b => b + '.');
    return { summary, bullets };
  }

  return { summary: cleaned, bullets: [] };
}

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
    sponsorsVisa?: boolean
    salary?: {
      min?: number
      max?: number
      currency?: string
      interval?: string
    }
    isGroup?: boolean
    groupKey?: string
    openingsCount?: number
    minSalary?: number
    maxSalary?: number
    salaryCurrency?: string
    salaryInterval?: string
    newestPostingDate?: number
    oldestPostingDate?: number
    maxMatchScore?: number
    allOpenings?: Array<any>
  }
  index: number
  onSave: (jobId: string) => void
  saved: boolean
  savedJobIds?: string[]
  match?: JobMatch
  onMatchUpdate?: (updatedMatch: JobMatch) => void
  theme?: 'light' | 'dark'
}

export function JobCard({ job, index, onSave, saved, savedJobIds = [], match: initialMatch, onMatchUpdate, theme = 'dark' }: JobCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [localMatch, setLocalMatch] = useState<JobMatch | undefined>(initialMatch)

  const { userId, getToken } = useAuth()
  
  // Resolve active profile & resumeId
  const profile = useQuery(
    api.profiles.getVerified, 
    userId ? { clerkId: userId } : "skip"
  )
  const draftProfile = useQuery(
    api.profiles.getDraft,
    profile === null && userId ? { clerkId: userId } : "skip"
  )
  const activeProfile = profile || draftProfile
  const resumeId = activeProfile?.resumeId

  const updateDraft = useMutation(api.profiles.updateDraft)

  // ATS Optimization States
  const [atsLoading, setAtsLoading] = useState(false)
  const [atsError, setAtsError] = useState('')
  const [atsResult, setAtsResult] = useState<any>(null)
  const [editedBullets, setEditedBullets] = useState<Record<number, string>>({})
  const [appliedStatus, setAppliedStatus] = useState<Record<number, 'idle' | 'saving' | 'saved'>>({})

  // Apply with ATLAS states
  const [applyTracking, setApplyTracking] = useState<'idle' | 'tracking' | 'tracked'>('idle')

  const handleApplyWithAtlas = async () => {
    setApplyTracking('tracking')
    try {
      const token = await getToken()
      // Track the application
      await trackApplication(token, {
        jobId: job._id,
        jobTitle: job.title,
        companyName: job.company,
        jobUrl: job.url,
        status: 'opened',
        atsPlatform: job.atsPlatform || 'unknown',
        appliedVia: 'dashboard'
      })
      setApplyTracking('tracked')
      // Open ATS page (extension will auto-fill if installed)
      window.open(job.url, '_blank', 'noopener,noreferrer')
      setTimeout(() => setApplyTracking('idle'), 3000)
    } catch (e) {
      console.error('Apply tracking failed:', e)
      setApplyTracking('idle')
      // Still open the page even if tracking fails
      window.open(job.url, '_blank', 'noopener,noreferrer')
    }
  }

  const runAtsCheck = async () => {
    if (!resumeId) {
      setAtsError('No active profile found. Please upload a resume first.')
      return
    }
    setAtsLoading(true)
    setAtsError('')
    try {
      const token = (await getToken()) || null
      const data = await fetchWithAuth('/career/resume/optimize', token, {
        method: 'POST',
        body: JSON.stringify({ resumeId, jobId: job._id })
      })
      setAtsResult(data)
      
      // Initialize edited bullets with suggested texts
      if (data.bulletSuggestions) {
        const initialEdits: Record<number, string> = {}
        data.bulletSuggestions.forEach((s: any, idx: number) => {
          initialEdits[idx] = s.suggestedText
        })
        setEditedBullets(initialEdits)
      }
    } catch (err: any) {
      setAtsError(err.message || 'Failed to run ATS scoring.')
    } finally {
      setAtsLoading(false)
    }
  }

  const handleApplySuggestion = async (idx: number, originalText: string) => {
    if (!activeProfile) return
    const editedText = editedBullets[idx] || originalText
    
    setAppliedStatus(prev => ({ ...prev, [idx]: 'saving' }))
    
    const updatedProjects = activeProfile.projects ? JSON.parse(JSON.stringify(activeProfile.projects)) : []
    const updatedLeadership = activeProfile.leadership ? JSON.parse(JSON.stringify(activeProfile.leadership)) : []
    
    let found = false
    
    // 1. Search in projects description lists
    for (let p of updatedProjects) {
      if (p.description && Array.isArray(p.description)) {
        const bulletIdx = p.description.indexOf(originalText)
        if (bulletIdx !== -1) {
          p.description[bulletIdx] = editedText
          found = true
          break
        }
      }
    }
    
    // 2. Search in leadership description lists (fallback)
    if (!found) {
      for (let l of updatedLeadership) {
        if (l.description && Array.isArray(l.description)) {
          const bulletIdx = l.description.indexOf(originalText)
          if (bulletIdx !== -1) {
            l.description[bulletIdx] = editedText
            found = true
            break
          }
        }
      }
    }
    
    if (!found) {
      setAtsError("Could not locate the original bullet point in your profile to update.")
      setAppliedStatus(prev => ({ ...prev, [idx]: 'idle' }))
      return
    }

    try {
      await updateDraft({
        profileId: activeProfile._id,
        summary: activeProfile.summary || '',
        experienceYears: activeProfile.experienceYears || 0,
        skills: activeProfile.skills || [],
        education: activeProfile.education || [],
        projects: updatedProjects,
        leadership: updatedLeadership,
        certifications: activeProfile.certifications || [],
      })
      
      setAppliedStatus(prev => ({ ...prev, [idx]: 'saved' }))
      
      // Re-trigger optimization to update ATS score with the newly applied text
      setTimeout(() => {
        runAtsCheck()
      }, 500)
    } catch (err) {
      console.error("Failed to update profile draft:", err)
      setAppliedStatus(prev => ({ ...prev, [idx]: 'idle' }))
    }
  }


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

  const formatRelativeTime = (sec: number) => {
    const diff = (Date.now() - sec * 1000) / 1000;
    if (diff < 60) return 'just now';
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'yesterday';
    return `${days}d ago`;
  };

  const formatSalaryRange = () => {
    const min = job.minSalary;
    const max = job.maxSalary;
    const currency = job.salaryCurrency || 'USD';
    const interval = job.salaryInterval || 'yr';
    if (min === undefined && max === undefined) return null;
    const currSym = currency === 'USD' ? '$' : currency;
    const formatNum = (num: number) => num >= 1000 ? `${num / 1000}k` : num.toString();

    if (min !== undefined && max !== undefined) {
      if (min === max) {
        return `${currSym}${formatNum(min)} / ${interval}`;
      }
      return `${currSym}${formatNum(min)} - ${currSym}${formatNum(max)} / ${interval}`;
    } else if (min !== undefined) {
      return `>= ${currSym}${formatNum(min)} / ${interval}`;
    } else if (max !== undefined) {
      return `<= ${currSym}${formatNum(max)} / ${interval}`;
    }
    return null;
  };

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
      className={`rounded-2xl relative transition-all duration-300 group ${
        theme === 'light'
          ? 'bg-white border border-slate-200 hover:border-slate-300 shadow-sm hover:shadow'
          : 'bg-[#0f0f0f] border border-white/[0.06] hover:border-white/[0.12] hover:bg-[#121212]'
      }`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
    >
      {/* ATS Match Score Hover Badge */}
      {localMatch && (
        <div
          className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-95 group-hover:scale-100 z-10"
          style={{ transform: 'translateZ(20px)' }}
        >
          <MatchScoreRing score={localMatch.matchScore} size={48} animate={true} />
        </div>
      )}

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
                <p className={`text-sm font-medium capitalize mt-0.5 flex items-center gap-2 ${theme === 'light' ? 'text-slate-500' : 'text-white/55'}`}>
                  <span>{job.company}</span>
                  {job.openingsCount && job.openingsCount > 1 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-[#5b73ff]/15 text-[#7a93ff] border border-[#5b73ff]/25">
                      {job.openingsCount} Openings
                    </span>
                  )}
                </p>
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

              {job.isGroup && formatSalaryRange() ? (
                <div className="flex items-center gap-1 text-[10px] text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-md border border-[#00c781]/20">
                  <DollarSign className="w-3 h-3" />
                  <span>{formatSalaryRange()}</span>
                </div>
              ) : job.salary && formatSalary() ? (
                <div className="flex items-center gap-1 text-[10px] text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-md border border-[#00c781]/20">
                  <DollarSign className="w-3 h-3" />
                  <span>{formatSalary()}</span>
                </div>
              ) : null}

              {/* Visa Sponsorship Badge — critical for international students */}
              {job.sponsorsVisa === true && (
                <span
                  title="This company sponsors H1B/OPT visas"
                  className="px-2 py-0.5 rounded-md text-[9px] font-mono border border-[#10b981]/30 bg-[#10b981]/10 text-[#10b981] flex items-center gap-1"
                >
                  <span>🛂</span> Sponsors Visa
                </span>
              )}
              {job.sponsorsVisa === false && (
                <span
                  title="This company does not sponsor visas"
                  className="px-2 py-0.5 rounded-md text-[9px] font-mono border border-red-500/20 bg-red-500/5 text-red-400/70"
                >
                  No Sponsorship
                </span>
              )}

              {localMatch && (
                <span className="px-2 py-0.5 rounded-md text-[9px] font-mono border border-[#5b73ff]/20 bg-[#5b73ff]/5 text-[#5b73ff] capitalize">
                  {localMatch.difficulty.replace('_', ' ')} Difficulty
                </span>
              )}
            </div>

            {/* Description Preview */}
            {job.description && (
              <p className={`text-xs mt-3.5 line-clamp-2 leading-relaxed ${
                theme === 'light' ? 'text-slate-500' : 'text-white/45'
              }`}>
                {stripHtml(job.description)}
              </p>
            )}

            {/* Main Action Links */}
            <div className={`flex items-center gap-3 pt-1 border-t mt-4 ${theme === 'light' ? 'border-slate-100' : 'border-white/[0.04]'}`}>
              <button
                onClick={handleApplyWithAtlas}
                disabled={applyTracking === 'tracking'}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.97] disabled:opacity-60"
                style={{
                  background: applyTracking === 'tracked'
                    ? '#10b981'
                    : 'linear-gradient(135deg, #5b73ff, #8b5cf6)',
                  boxShadow: applyTracking === 'tracked'
                    ? '0 0 16px rgba(16,185,129,0.25)'
                    : '0 0 16px rgba(91,115,255,0.25)',
                }}
              >
                {applyTracking === 'tracking' ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Tracking...</>
                ) : applyTracking === 'tracked' ? (
                  <><CheckCircle className="w-3.5 h-3.5" /> Tracked + Opened</>
                ) : (
                  <><Zap className="w-3.5 h-3.5" /> Apply with ATLAS</>
                )}
              </button>

              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                  theme === 'light'
                    ? 'border-slate-200 text-slate-500 bg-white hover:text-slate-700 hover:bg-slate-50'
                    : 'border-white/[0.07] text-white/35 hover:text-white/60 hover:border-white/15 bg-white/[0.01]'
                }`}
              >
                Direct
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
                <div className={`text-xs leading-relaxed p-4 rounded-xl border space-y-3 ${
                  theme === 'light'
                    ? 'bg-slate-50 border-slate-100 text-slate-600'
                    : 'bg-white/[0.01] border-white/[0.04] text-white/45'
                }`}>
                  {(() => {
                    const { summary, bullets } = formatJobDescription(job.description);
                    const truncatedSummary = summary.length > 300 ? summary.substring(0, 300) + '...' : summary;
                    return (
                      <>
                        <p>{truncatedSummary}</p>
                        {bullets.length > 0 && (
                          <ul className="list-disc pl-5 space-y-1.5 mt-2">
                            {bullets.map((b, bIdx) => (
                              <li key={bIdx} className="leading-normal">{b}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    );
                  })()}
                </div>
                
                <div className={`flex items-center gap-2 text-[10px] font-mono mt-3 ${theme === 'light' ? 'text-slate-400' : 'text-white/25'}`}>
                  <Calendar className="w-3.5 h-3.5" />
                  {job.isGroup && job.newestPostingDate && job.oldestPostingDate ? (
                    <span>
                      Newest: {formatRelativeTime(job.newestPostingDate)} • Oldest: {formatRelativeTime(job.oldestPostingDate)}
                    </span>
                  ) : (
                    <span>Posted on: {formattedDate} ({formatRelativeTime(job.datePosted)})</span>
                  )}
                </div>

                {/* Individual Openings list inside expanded details */}
                {job.isGroup && job.allOpenings && job.allOpenings.length > 1 && (
                  <div className={`mt-5 pt-4 border-t ${theme === 'light' ? 'border-slate-200' : 'border-white/[0.04]'}`}>
                    <div className="flex items-center gap-2 mb-3">
                      <ChevronDown className="w-4 h-4 text-[#5b73ff]" />
                      <h5 className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-slate-600' : 'text-white/60'}`}>
                        All Openings ({job.allOpenings.length})
                      </h5>
                    </div>
                    <div className="space-y-3">
                      {job.allOpenings.map((op: any, opIdx: number) => {
                        const opSalary = op.salary ? (() => {
                          const { min, max, currency, interval } = op.salary;
                          const currSym = currency === 'USD' ? '$' : (currency || '');
                          const formatNum = (num: number) => num >= 1000 ? `${num / 1000}k` : num.toString();
                          if (min !== undefined && max !== undefined) {
                            return min === max ? `${currSym}${formatNum(min)} / ${interval}` : `${currSym}${formatNum(min)} - ${currSym}${formatNum(max)} / ${interval}`;
                          }
                          return null;
                        })() : null;

                        const opDate = new Date(op.datePosted * 1000).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        });

                        const opSaved = savedJobIds.includes(op._id);

                        return (
                          <div
                            key={op._id}
                            className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border ${
                              theme === 'light' 
                                ? 'bg-slate-50 border-slate-200' 
                                : 'bg-white/[0.01] border-white/[0.04] hover:bg-white/[0.02]'
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-xs font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-white/80'}`}>
                                  Opening #{opIdx + 1}
                                </span>
                                {op.remoteStatus && <span className={`px-2 py-0.5 rounded text-[9px] font-mono border capitalize ${
                                  theme === 'light'
                                    ? 'border-slate-200 bg-slate-50 text-slate-500'
                                    : 'border-white/[0.06] bg-white/[0.02] text-white/40'
                                }`}>{op.remoteStatus}</span>}
                                <span className={`text-[10px] font-mono ${theme === 'light' ? 'text-slate-400' : 'text-white/35'}`}>
                                  Posted {formatRelativeTime(op.datePosted)} ({opDate})
                                </span>
                              </div>
                              <div className="flex items-center gap-4 text-[10px] font-mono text-white/40 flex-wrap">
                                <span>📍 {op.location}</span>
                                {opSalary && <span className="text-[#00c781]">💰 {opSalary}</span>}
                                {op.atsPlatform && <span>🔌 ATS: {op.atsPlatform}</span>}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <a
                                href={op.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#5b73ff] hover:opacity-90 active:scale-[0.97] rounded-xl text-xs font-semibold text-white transition-all"
                              >
                                Apply
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <button
                                onClick={() => onSave(op._id)}
                                className={`flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-medium transition-all ${
                                  opSaved
                                    ? 'border-[#f59e0b]/30 text-[#f59e0b] bg-[#f59e0b]/10 hover:border-[#f59e0b]/40'
                                    : theme === 'light'
                                      ? 'border-slate-200 text-slate-500 bg-white hover:text-slate-700 hover:bg-slate-50'
                                      : 'border-white/10 hover:border-white/20 text-white/50 bg-white/[0.01]'
                                }`}
                              >
                                <Bookmark className="w-3.5 h-3.5" fill={opSaved ? 'currentColor' : 'none'} />
                                {opSaved ? 'Saved' : 'Save'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ATS Scoring and Improvement Section */}
                <div className={`mt-5 pt-4 border-t ${theme === 'light' ? 'border-slate-200' : 'border-white/[0.04]'}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-[#5b73ff]" />
                    <h5 className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-slate-600' : 'text-white/60'}`}>
                      ATS Score & Resume Optimizer
                    </h5>
                  </div>
                  
                  {!atsResult ? (
                    <button
                      onClick={runAtsCheck}
                      disabled={atsLoading}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all text-[#5b73ff] border-[#5b73ff]/30 bg-[#5b73ff]/5 hover:bg-[#5b73ff]/10 disabled:opacity-50 active:scale-[0.98]"
                    >
                      {atsLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Analyzing Match Rate...
                        </>
                      ) : (
                        'Check ATS Score & Improve'
                      )}
                    </button>
                  ) : (
                    <div className="space-y-4">
                      {/* Score Meter */}
                      <div className="flex flex-col md:flex-row md:items-center gap-6 p-4 rounded-xl border bg-slate-50 dark:bg-[#151515] border-slate-200 dark:border-white/[0.05] transition-colors duration-300">
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <div className="relative flex items-center justify-center w-16 h-16 rounded-full border-2 border-white/[0.08]"
                               style={{
                                 background: `conic-gradient(from 0deg, ${
                                   atsResult.atsScoreEstimate >= 80 ? '#00c781' : atsResult.atsScoreEstimate >= 60 ? '#f59e0b' : '#ef4444'
                                 } ${atsResult.atsScoreEstimate * 3.6}deg, transparent 0deg)`
                               }}>
                            <div className="absolute w-[56px] h-[56px] rounded-full flex flex-col items-center justify-center bg-white dark:bg-[#121212]">
                              <span className="text-base font-mono font-bold">{atsResult.atsScoreEstimate}%</span>
                              <span className="text-[7px] uppercase tracking-wider text-slate-400 dark:text-white/30">Score</span>
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-bold">Estimated ATS Fit</div>
                            <div className="text-[10px] text-slate-400 dark:text-white/40">
                              {atsResult.atsScoreEstimate >= 80 
                                ? 'Strong Match: Highly optimized for this description.' 
                                : atsResult.atsScoreEstimate >= 60 
                                  ? 'Good Match: Minor adjustments can boost this.' 
                                  : 'Gap Detected: Requires targeting key skills.'}
                            </div>
                          </div>
                        </div>
                        
                        {/* Missing Skills tags */}
                        {atsResult.missingSkills && atsResult.missingSkills.length > 0 && (
                           <div className="flex-1">
                            <div className="text-[10px] font-mono uppercase tracking-wider mb-1.5 text-slate-400 dark:text-white/35">
                              Missing Keywords / Skills
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {atsResult.missingSkills.map((s: string, idx: number) => (
                                <span key={idx} className="px-2 py-0.5 rounded text-[9px] font-mono border border-red-500/20 bg-red-500/5 text-red-400">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Bullet Rewrites */}
                      {atsResult.bulletSuggestions && atsResult.bulletSuggestions.length > 0 && (
                        <div className="space-y-3">
                          <h6 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-white/35">
                            Grounded Bullet Point Rewrites
                          </h6>
                          <div className="space-y-3">
                            {atsResult.bulletSuggestions.map((s: any, idx: number) => (
                              <div key={idx} className="p-4 rounded-xl border space-y-3 bg-slate-50 dark:bg-[#151515] border-slate-200 dark:border-white/[0.04]">
                                <div className="space-y-1">
                                  <div className="text-[10px] font-mono text-slate-400 dark:text-white/35">Reason & Impact:</div>
                                  <div className="text-xs italic text-[#f59e0b]/80">{s.reason}</div>
                                </div>
                                <div className="space-y-1">
                                  <div className="text-[10px] font-mono text-slate-400 dark:text-white/35">Original Bullet:</div>
                                  <div className="text-xs text-slate-600 dark:text-white/50">
                                    "{s.originalText}"
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <div className="text-[10px] font-mono text-slate-400 dark:text-white/35">Suggested Bullet (Editable):</div>
                                  <textarea
                                    value={editedBullets[idx] !== undefined ? editedBullets[idx] : s.suggestedText}
                                    onChange={(e) => setEditedBullets(prev => ({ ...prev, [idx]: e.target.value }))}
                                    className="w-full min-h-[50px] p-2.5 rounded-lg text-xs font-mono border outline-none resize-y transition-colors bg-white dark:bg-white/[0.01] border-slate-300 dark:border-white/10 text-slate-700 dark:text-white/80 focus:border-[#5b73ff] dark:focus:border-[#5b73ff]"
                                  />
                                </div>
                                <div className="flex items-center gap-2 justify-end">
                                  {appliedStatus[idx] === 'saved' ? (
                                    <div className="flex items-center gap-1 text-[11px] text-[#00c781] font-semibold">
                                      <CheckCircle className="w-3.5 h-3.5" />
                                      Saved to Profile!
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => handleApplySuggestion(idx, s.originalText)}
                                      disabled={appliedStatus[idx] === 'saving'}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all text-[#00c781] border-[#00c781]/25 bg-[#00c781]/5 hover:bg-[#00c781]/10 disabled:opacity-50"
                                    >
                                      {appliedStatus[idx] === 'saving' ? (
                                        <>
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                          Saving...
                                        </>
                                      ) : (
                                        'Apply Rewrite'
                                      )}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Retry Button */}
                      <button
                        onClick={runAtsCheck}
                        disabled={atsLoading}
                        className={`flex items-center gap-1 text-[10px] font-mono ${
                          theme === 'light' ? 'text-slate-400 hover:text-slate-600' : 'text-white/40 hover:text-white/60'
                        }`}
                      >
                        <Loader2 className={`w-3 h-3 ${atsLoading ? 'animate-spin' : ''}`} />
                        Refresh ATS Score
                      </button>
                    </div>
                  )}
                  
                  {atsError && (
                    <div className="flex items-start gap-1.5 text-red-400 text-xs mt-2 font-mono">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{atsError}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Intelligent Match Preview Hover Card */}
      {localMatch && (
        <div className="absolute left-[102%] top-0 w-80 bg-[#0a0a0a]/95 border border-white/10 rounded-2xl p-5 shadow-2xl backdrop-blur-xl z-50 pointer-events-none hidden lg:group-hover:block transition-all duration-150 animate-fadeIn font-sans">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">Match Preview</h4>
            <MatchQualityIndicators
              matchScore={localMatch.matchScore}
              confidence={localMatch.confidence}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl">
              <div className="text-[9px] text-white/40 font-mono uppercase">Overall Match</div>
              <div className="text-lg font-bold font-mono text-[#5b73ff]">{localMatch.matchScore}%</div>
            </div>
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl flex items-center justify-center">
              <MatchScoreRing score={localMatch.matchScore} size={56} animate={true} />
            </div>
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl">
              <div className="text-[9px] text-white/40 font-mono uppercase">Skills Match</div>
              <div className="text-sm font-bold font-mono text-white">
                {localMatch.breakdown?.Skills != null ? `${Math.round(localMatch.breakdown.Skills)}%` : 'N/A'}
              </div>
            </div>
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl">
              <div className="text-[9px] text-white/40 font-mono uppercase">Exp Match</div>
              <div className="text-sm font-bold font-mono text-white">
                {localMatch.breakdown?.Experience != null ? `${Math.round(localMatch.breakdown.Experience)}%` : 'N/A'}
              </div>
            </div>
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl">
              <div className="text-[9px] text-white/40 font-mono uppercase">Edu Match</div>
              <div className="text-sm font-bold font-mono text-white">
                {localMatch.breakdown?.Education != null ? `${Math.round(localMatch.breakdown.Education)}%` : 'N/A'}
              </div>
            </div>
            <div className="bg-white/[0.02] border border-white/[0.04] p-2.5 rounded-xl">
              <div className="text-[9px] text-white/40 font-mono uppercase">Project Match</div>
              <div className="text-sm font-bold font-mono text-white">
                {localMatch.breakdown?.Projects != null ? `${Math.round(localMatch.breakdown.Projects)}%` : 'N/A'}
              </div>
            </div>
          </div>

          {localMatch.fitExplanation && (
            <div className="mb-4">
              <div className="text-[9px] text-white/40 font-mono uppercase mb-1">Reasoning</div>
              <p className="text-[11px] text-white/70 leading-relaxed bg-white/[0.01] border border-white/[0.03] p-2.5 rounded-xl">
                {localMatch.fitExplanation}
              </p>
            </div>
          )}

          <ExtractionConfidenceCaveat extractionConfidence={localMatch.extractionConfidence ?? null} />

          <div className="space-y-3">
            {localMatch.skillsComparison?.matched && localMatch.skillsComparison.matched.length > 0 && (
              <div>
                <div className="text-[9px] text-white/40 font-mono uppercase mb-1.5">Top Matched Skills</div>
                <div className="flex flex-wrap gap-1">
                  {localMatch.skillsComparison.matched.slice(0, 4).map((s, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-[#00c781]/15 text-[#00c781] text-[9px] font-mono">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {localMatch.skillsComparison?.missing && localMatch.skillsComparison.missing.length > 0 && (
              <div>
                <div className="text-[9px] text-white/40 font-mono uppercase mb-1.5">Top Missing Skills</div>
                <div className="flex flex-wrap gap-1">
                  {localMatch.skillsComparison.missing.slice(0, 4).map((s, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-red-500/15 text-red-400 text-[9px] font-mono">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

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
