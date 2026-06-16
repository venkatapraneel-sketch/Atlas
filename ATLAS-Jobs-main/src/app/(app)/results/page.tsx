'use client'

import { useRef, useState, useCallback, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation, usePaginatedQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { JobCard } from '@/components/jobs/JobCard'
import { 
  Search, Trash2, ArrowLeft, ArrowRight, RotateCw, Sparkles, Loader2,
  RefreshCw, Clock, Radio, Bell, Info, ChevronDown
} from 'lucide-react'
import { runMatch } from '@/lib/api/matches'
import { JobMatch } from '@/types/match'

// Facet type definitions
type RemoteStatusType = 'remote' | 'hybrid' | 'onsite'
type ExperienceLevelType = 'intern' | 'entry'
type ATSPlatformType = 'greenhouse' | 'lever' | 'ashby' | 'workday'

interface Filters {
  search: string
  remoteStatus: Set<RemoteStatusType>
  experienceLevel: Set<ExperienceLevelType>
  atsPlatform: Set<ATSPlatformType>
}

const DEFAULT_FILTERS: Filters = {
  search: '',
  remoteStatus: new Set(),
  experienceLevel: new Set(),
  atsPlatform: new Set()
}

export default function ResultsPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { userId, getToken } = useAuth()

  // Saved / bookmarked jobs sync
  const savedJobIds = (useQuery(api.jobs.getSavedIds, { userId: userId ?? '' }) ?? []) as string[]
  const saveJob = useMutation(api.jobs.saveJob)
  const unsaveJob = useMutation(api.jobs.unsaveJob)

  // Filter States
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'company'>('newest')
  const [page, setPage] = useState(0)
  const pageSize = 10

  // ──────────────────────────────────────────────────────────────────────────────
  // Countdown Timer state
  // ──────────────────────────────────────────────────────────────────────────────
  const [timeRemaining, setTimeRemaining] = useState({ hours: 1, minutes: 15, seconds: 47 })
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        let s = prev.seconds - 1
        let m = prev.minutes
        let h = prev.hours
        if (s < 0) {
          s = 59
          m -= 1
        }
        if (m < 0) {
          m = 59
          h -= 1
        }
        if (h < 0) {
          h = 5
          m = 0
          s = 0
        }
        return { hours: h, minutes: m, seconds: s }
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // ──────────────────────────────────────────────────────────────────────────────
  // Candidate Intelligence & Matching Integration
  // ──────────────────────────────────────────────────────────────────────────────
  const profile = useQuery(
    api.profiles.getVerified, 
    userId ? { clerkId: userId } : "skip"
  )
  const draftProfile = useQuery(
    api.profiles.getDraft,
    profile === null && userId ? { clerkId: userId } : "skip"
  )
  const activeProfile = profile || draftProfile

  const matchesList = useQuery(
    (api as any).matching.listMatches,
    activeProfile ? { userId: activeProfile.userId } : "skip"
  )

  const matchMap = useMemo(() => {
    const map: Record<string, JobMatch> = {}
    if (matchesList) {
      matchesList.forEach((m: any) => {
        map[m.jobId] = m as JobMatch
      })
    }
    return map
  }, [matchesList])

  const [matchingStatus, setMatchingStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle')

  // Debounce search text
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(filters.search)
      setPage(0) // Reset to first page on new search
    }, 250)
    return () => clearTimeout(handler)
  }, [filters.search])

  // Map filters for Convex query arguments
  const queryArgs = useMemo(() => {
    return {
      remoteStatus: filters.remoteStatus.size > 0 ? Array.from(filters.remoteStatus) : undefined,
      experienceLevel: filters.experienceLevel.size > 0 ? Array.from(filters.experienceLevel) : undefined,
      atsPlatform: filters.atsPlatform.size > 0 ? Array.from(filters.atsPlatform) : undefined,
    }
  }, [filters])

  // Paginated Convex Query
  const { results, status, loadMore } = usePaginatedQuery(
    api.jobs.listJobs,
    queryArgs,
    { initialNumItems: 20 }
  )

  // Handle pagination load triggers
  useEffect(() => {
    const needed = (page + 1) * pageSize
    if (results.length < needed && status === 'CanLoadMore') {
      loadMore(pageSize)
    }
  }, [page, results.length, status, loadMore])

  // Automatically run matching in the background when active jobs or profile changes
  useEffect(() => {
    if (!activeProfile || !results || results.length === 0 || matchingStatus === 'running') return
    
    const runMatchingEngine = async () => {
      setMatchingStatus('running')
      try {
        const token = await getToken()
        const jobIds = results.map(j => j._id)
        await runMatch(token, {
          resumeId: activeProfile.resumeId,
          jobIds
        })
        setMatchingStatus('success')
      } catch (err) {
        console.error('Error running match:', err)
        setMatchingStatus('failed')
      }
    }

    runMatchingEngine()
  }, [activeProfile, results, getToken])

  // Client-side sorting, search filtering, & page slicing
  const processedJobs = useMemo(() => {
    let jobs = [...results]
    
    // Client-side search filtering
    if (debouncedSearch) {
      const s = debouncedSearch.toLowerCase()
      jobs = jobs.filter(j => 
        j.title.toLowerCase().includes(s) || 
        j.company.toLowerCase().includes(s)
      )
    }
    
    // Sort logic
    if (sortBy === 'company') {
      jobs.sort((a, b) => a.company.localeCompare(b.company))
    } else {
      jobs.sort((a, b) => b.datePosted - a.datePosted)
    }

    // Slice for pagination
    const start = page * pageSize
    return jobs.slice(start, start + pageSize)
  }, [results, sortBy, page, debouncedSearch])

  const totalPages = Math.ceil(results.length / pageSize) || 1
  const hasNext = (page + 1) * pageSize < results.length || status === 'CanLoadMore' || status === 'LoadingMore'
  const hasPrev = page > 0

  const handleNextPage = () => {
    if (hasNext) {
      setPage(p => p + 1)
    }
  }

  const handlePrevPage = () => {
    if (hasPrev) {
      setPage(p => p - 1)
    }
  }

  const handleSave = useCallback(async (jobId: string) => {
    if (!userId) return
    const isSaved = savedJobIds.includes(jobId)
    if (isSaved) {
      await unsaveJob({ userId, jobId: jobId as any })
    } else {
      await saveJob({ userId, jobId: jobId as any })
    }
  }, [savedJobIds, userId, saveJob, unsaveJob])

  const toggleFilter = <T extends RemoteStatusType | ExperienceLevelType | ATSPlatformType>(
    key: 'remoteStatus' | 'experienceLevel' | 'atsPlatform',
    val: T
  ) => {
    setFilters(prev => {
      const next = new Set(prev[key] as Set<T>)
      next.has(val) ? next.delete(val) : next.add(val)
      return { ...prev, [key]: next }
    })
    setPage(0) // Reset to first page
  }

  useGSAP(() => {
    gsap.fromTo('.board-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }
    )
  }, { scope: containerRef })

  const isLoading = status === 'LoadingFirstPage'

  return (
    <div ref={containerRef} className="bg-[#f8fafc] text-slate-800 -mx-6 -my-10 px-8 py-10 min-h-screen">
      
      {/* Tabs Navigation */}
      <div className="flex items-center gap-6 border-b border-slate-200/80 mb-6 shrink-0">
        <Link 
          href="/results" 
          className="text-sm font-bold text-[#0f172a] border-b-2 border-[#0f172a] pb-3 -mb-[2px]"
        >
          Matches
        </Link>
        <Link 
          href="/oracle" 
          className="text-sm font-semibold text-slate-400 hover:text-slate-600 transition-colors pb-3 -mb-[2px]"
        >
          Internship Oracle
        </Link>
      </div>

      {/* 1. Header Panel */}
      <div className="board-header flex items-center justify-between gap-4 mb-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Internship Board
          </h1>
          <p className="text-slate-400 text-xs mt-1">
            {results.length} listings · Updated about 5 hours ago
          </p>
        </div>

        <button 
          onClick={() => window.location.reload()}
          className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 rounded-lg text-slate-700 bg-white hover:bg-slate-50 transition-colors font-semibold text-xs shadow-sm cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          Refresh
        </button>
      </div>

      {/* 2. Wave Countdown Banner */}
      <div className="bg-[#f1f5f9] border border-slate-200/60 rounded-xl p-3 flex items-center gap-3 mb-6 shadow-sm">
        <svg className="w-5 h-5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
        </svg>
        <span className="text-slate-700 text-xs font-semibold">Next wave in</span>
        <div className="flex items-center gap-1.5 ml-1 font-mono text-xs">
          <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">{timeRemaining.hours.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-slate-400 font-sans font-bold">H</span>
          <span className="text-slate-300">:</span>
          <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">{timeRemaining.minutes.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-slate-400 font-sans font-bold">M</span>
          <span className="text-slate-300">:</span>
          <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">{timeRemaining.seconds.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-slate-400 font-sans font-bold">S</span>
        </div>
      </div>

      {/* 3. How This Board Works Box */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-slate-500" />
          <h3 className="font-bold text-sm text-slate-900">How this board works</h3>
        </div>
        <p className="text-slate-500 text-xs leading-relaxed mb-6">
          We pull AI-enriched internship listings directly from <strong className="text-slate-800">170,000+ employer career sites & ATS</strong> — not aggregated job boards. Every listing links straight to the employer&apos;s career page. Refreshed <strong className="text-slate-800">hourly</strong>, synced every 6 hours.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 mb-0.5">Hourly refresh</h4>
              <p className="text-[11px] text-slate-400 leading-normal">New waves synced 4x daily from 120k+ orgs</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 mb-0.5">Direct source</h4>
              <p className="text-[11px] text-slate-400 leading-normal">Apply on the employer&apos;s own career site — no middleman</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 mb-0.5">333 new</h4>
              <p className="text-[11px] text-slate-400 leading-normal">Track any opportunity with one click</p>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 font-medium font-mono">
          Sources include Greenhouse, Lever, Workday, iCIMS, Ashby, BambooHR, SmartRecruiters, Taleo, JazzHR, Jobvite, and 25+ more ATS platforms. Powered by Fantastic.jobs.
        </div>
      </div>

      {/* 4. Search and Filters Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search bar input */}
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title or company..."
              value={filters.search}
              onChange={e => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs text-slate-700 placeholder-slate-400 focus:bg-white focus:border-[#5b73ff]/50 focus:outline-none transition-all"
            />
          </div>

          {/* State filter dropdown */}
          <div className="relative min-w-[150px] cursor-pointer">
            <select
              value="all"
              onChange={() => {}}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700 font-semibold appearance-none focus:outline-none pr-8 cursor-pointer"
            >
              <option value="all">All States</option>
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Search submit button */}
          <button
            onClick={() => {}}
            className="flex items-center justify-center gap-2 bg-[#0f172a] hover:bg-[#1e293b] text-white px-6 py-3 rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            Search
          </button>
        </div>

        {/* Bottom row actions */}
        <div className="flex items-center gap-3 pt-3 border-t border-slate-50">
          {/* Newest first sort */}
          <div className="relative cursor-pointer min-w-[120px]">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[11px] text-slate-600 font-semibold appearance-none pr-8 focus:outline-none cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="company">Company Name</option>
            </select>
            <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Remote Toggle */}
          <button
            onClick={() => toggleFilter('remoteStatus', 'remote')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-all ${
              filters.remoteStatus.has('remote')
                ? 'border-[#38bdf8]/40 bg-[#38bdf8]/10 text-[#0284c7]'
                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            <Radio className="w-3 h-3" />
            Remote
          </button>

          {/* Live matching status */}
          {matchingStatus === 'running' && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#00c781]/20 bg-[#00c781]/5 text-[10px] text-[#00c781] font-mono font-bold animate-pulse ml-auto">
              <Loader2 className="w-3 h-3 animate-spin" />
              Matching...
            </div>
          )}
        </div>
      </div>

      {/* 5. Listings list */}
      <div className="space-y-4">
        {results.length > 0 && (
          <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2">
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, results.length)} of {results.length}
          </div>
        )}

        {isLoading ? (
          // Skeleton Loading
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 p-6 rounded-2xl space-y-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-slate-100 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-100 rounded w-1/3" />
                  <div className="h-3 bg-slate-100 rounded w-1/4" />
                </div>
              </div>
              <div className="h-10 bg-slate-100 rounded w-full mt-2" />
            </div>
          ))
        ) : processedJobs.length === 0 ? (
          <div className="bg-white border border-slate-200 p-20 rounded-2xl text-center shadow-sm">
            <p className="font-display text-2xl font-bold text-slate-700 mb-2">
              No jobs found
            </p>
            <p className="text-sm text-slate-400 mb-6">
              Try expanding your search query or changing filters.
            </p>
            <button
              onClick={() => {
                setFilters(DEFAULT_FILTERS)
                setPage(0)
              }}
              className="px-4 py-2 bg-[#5b73ff] text-white text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {processedJobs.map((job, idx) => (
                <JobCard
                  key={job._id}
                  job={job}
                  index={idx}
                  onSave={handleSave}
                  saved={savedJobIds.includes(job._id)}
                  match={matchMap[job._id]}
                  theme="light"
                />
              ))}
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-6">
              <div className="text-xs text-slate-400 font-mono">
                Showing page <span className="text-slate-600 font-semibold">{page + 1}</span> of <span className="text-slate-600 font-semibold">{totalPages}</span>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevPage}
                  disabled={!hasPrev}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 transition-all disabled:opacity-30 disabled:pointer-events-none font-mono font-semibold shadow-sm cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Prev
                </button>

                <button
                  onClick={handleNextPage}
                  disabled={!hasNext}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 transition-all disabled:opacity-30 disabled:pointer-events-none font-mono font-semibold shadow-sm cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                
                {status === 'LoadingMore' && (
                  <RotateCw className="w-3.5 h-3.5 text-slate-400 animate-spin" />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
