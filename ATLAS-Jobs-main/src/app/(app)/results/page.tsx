'use client'

import { useRef, useState, useCallback, useMemo, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation, usePaginatedQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { JobCard } from '@/components/jobs/JobCard'
import { 
  SlidersHorizontal, Search, Trash2, ArrowLeft, ArrowRight, RotateCw, 
  Sparkles, Loader2, Info, Clock, Bell, RefreshCw 
} from 'lucide-react'
import { runMatch } from '@/lib/api/matches'
import { fetchWithAuth } from '@/lib/api/client'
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

function ResultsPageContent() {
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<HTMLDivElement>(null)
  const { userId, getToken } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')

  // Saved / bookmarked jobs sync
  const savedJobIds = (useQuery(api.jobs.getSavedIds, { userId: userId ?? '' }) ?? []) as string[]
  const savedJobsDetails = useQuery(api.jobs.listSavedJobs, { userId: userId ?? '' })
  const savedJobsList = savedJobsDetails ?? []
  const saveJob = useMutation(api.jobs.saveJob)
  const unsaveJob = useMutation(api.jobs.unsaveJob)

  // Tab states: 'opportunities' | 'saved', with sub-tab 'all' | 'internships' | 'jobs'
  const [activeTab, setActiveTab] = useState<'opportunities' | 'saved'>('opportunities')
  const [opportunitySubTab, setOpportunitySubTab] = useState<'all' | 'internships' | 'jobs'>('all')

  useEffect(() => {
    if (tabParam === 'saved') {
      setActiveTab('saved')
    } else if (tabParam === 'internships') {
      setActiveTab('opportunities')
      setOpportunitySubTab('internships')
    } else if (tabParam === 'jobs') {
      setActiveTab('opportunities')
      setOpportunitySubTab('jobs')
    } else {
      setActiveTab('opportunities')
      setOpportunitySubTab('all')
    }
  }, [tabParam])

  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState<'match' | 'newest' | 'company'>('match')
  const [showFilters, setShowFilters] = useState(true)

  // Sub-tab derived employment filter (internships vs full-time jobs)
  const subTabEmploymentTypes = useMemo(() => {
    if (opportunitySubTab === 'internships') return new Set(['Internship'])
    if (opportunitySubTab === 'jobs') return new Set(['New Grad', 'Full-Time', 'Contract'])
    return new Set(['All'])
  }, [opportunitySubTab])

  // Unified Board Employment Type Filters (manual facet)
  const [selectedEmploymentTypes, setSelectedEmploymentTypes] = useState<Set<string>>(new Set(['All']))

  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })

  const triggerSync = useCallback(async () => {
    try {
      const token = await getToken()
      await fetchWithAuth('/pipeline/ingest', token, {
        method: 'POST',
        body: JSON.stringify({
          sources: ["Summer2026-Internships", "New-Grad-Positions"],
          use_jobspy: false
        })
      })
      console.log("Automatic timed sync triggered successfully.")
    } catch (err) {
      console.error("Failed to trigger automatic sync:", err)
    }
  }, [getToken])

  // Real countdown: tick every second, recalculate from clock each time
  useEffect(() => {
    const tick = () => {
      const now = new Date().getTime()
      const msIn4Hours = 4 * 60 * 60 * 1000
      const nextBoundary = Math.ceil(now / msIn4Hours) * msIn4Hours
      const diff = Math.max(0, nextBoundary - now)
      const totalSeconds = Math.floor(diff / 1000)
      const h = Math.floor(totalSeconds / 3600)
      const m = Math.floor((totalSeconds % 3600) / 60)
      const s = totalSeconds % 60
      setTimeRemaining({ hours: h, minutes: m, seconds: s })
      // When timer hits zero, trigger sync
      if (totalSeconds === 0) {
        triggerSync()
      }
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [triggerSync])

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

  const activeRun = useQuery(api.ingestionRuns.getActive)

  // Map filters for Convex query arguments — merge sub-tab filter with manual facet
  const queryArgs = useMemo(() => {
    const remoteFilter = Array.from(filters.remoteStatus)
    const atsFilter = Array.from(filters.atsPlatform)
    // Sub-tab filters take precedence over manual facet when a sub-tab is selected
    const effectiveEmpTypes = opportunitySubTab !== 'all' ? subTabEmploymentTypes : selectedEmploymentTypes
    const empFilter = Array.from(effectiveEmpTypes).filter(t => t !== 'All')

    return {
      clerkId: userId || undefined,
      remoteStatus: remoteFilter.length > 0 ? remoteFilter : undefined,
      atsPlatform: atsFilter.length > 0 ? atsFilter : undefined,
      employmentType: empFilter.length > 0 ? empFilter : undefined,
      search: debouncedSearch || undefined,
    }
  }, [filters, selectedEmploymentTypes, subTabEmploymentTypes, opportunitySubTab, userId, debouncedSearch])

  // Paginated Convex Query (ordered by matchScore desc on server side when sortBy === 'match'!)
  const { results, status, loadMore } = usePaginatedQuery(
    api.matching.listJobsWithMatches,
    queryArgs,
    { initialNumItems: 25 }
  )

  const [matchingStatus, setMatchingStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle')

  // Debounce search text
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(filters.search)
    }, 250)
    return () => clearTimeout(handler)
  }, [filters.search])

  const matchCounts = useQuery(api.matching.getMatchCounts, { clerkId: userId ?? '' })

  // Automatically trigger backend matching in the background if we have unmatched active jobs
  useEffect(() => {
    if (!activeProfile?.resumeId || !matchCounts || matchingStatus === 'running') return
    
    const { totalActiveJobs, totalMatchedJobs } = matchCounts
    
    if (totalMatchedJobs < totalActiveJobs) {
      const runMatchingEngine = async () => {
        setMatchingStatus('running')
        try {
          const token = await getToken()
          // Passing empty jobIds matches all active jobs in the background
          await runMatch(token, {
            resumeId: activeProfile.resumeId,
            jobIds: []
          })
          setMatchingStatus('success')
        } catch (err) {
          console.error('Error running bulk match:', err)
          setMatchingStatus('failed')
        }
      }
      runMatchingEngine()
    }
  }, [activeProfile, matchCounts, getToken, matchingStatus])

  // Infinite Scroll Observer Trigger
  useEffect(() => {
    if (activeTab === 'saved') return

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && status === 'CanLoadMore') {
        loadMore(25)
      }
    }, { threshold: 0.1, rootMargin: '150px' })

    const currentTarget = observerRef.current
    if (currentTarget) {
      observer.observe(currentTarget)
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget)
      }
    }
  }, [status, loadMore, activeTab])

  // Client-side sorting & filters for processed view
  const processedJobs = useMemo(() => {
    let jobs = activeTab === 'saved' ? [...savedJobsList] : [...results]
    
    // Client-side search filtering (only for saved jobs, query handles board search)
    if (activeTab === 'saved' && debouncedSearch) {
      const s = debouncedSearch.toLowerCase()
      jobs = jobs.filter(j => 
        j.title.toLowerCase().includes(s) || 
        j.company.toLowerCase().includes(s)
      )
    }

    // Client-side sorting override if sortBy is newest or company (Convex listJobsWithMatches default handles Match Fit sorting!)
    if (sortBy === 'company') {
      jobs.sort((a, b) => a.company.localeCompare(b.company))
    } else if (sortBy === 'newest') {
      jobs.sort((a, b) => b.datePosted - a.datePosted)
    }
    
    return jobs
  }, [results, savedJobsList, activeTab, sortBy, debouncedSearch])

  const handleSave = useCallback(async (jobId: string) => {
    if (!userId) return
    const isSaved = savedJobIds.includes(jobId)
    if (isSaved) {
      await unsaveJob({ userId, jobId: jobId as any })
    } else {
      await saveJob({ userId, jobId: jobId as any })
    }
  }, [savedJobIds, userId, saveJob, unsaveJob])

  const toggleFilter = <T extends RemoteStatusType | ATSPlatformType>(
    key: 'remoteStatus' | 'atsPlatform',
    val: T
  ) => {
    setFilters(prev => {
      const next = new Set(prev[key] as Set<T>)
      next.has(val) ? next.delete(val) : next.add(val)
      return { ...prev, [key]: next }
    })
  }

  const toggleEmploymentFilter = (type: string) => {
    setSelectedEmploymentTypes(prev => {
      const next = new Set(prev)
      if (type === 'All') {
        next.clear()
        next.add('All')
      } else {
        next.delete('All')
        if (next.has(type)) {
          next.delete(type)
        } else {
          next.add(type)
        }
        if (next.size === 0) {
          next.add('All')
        }
      }
      return next
    })
  }

  const clearAllFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setSelectedEmploymentTypes(new Set(['All']))
  }

  useGSAP(() => {
    gsap.fromTo('.results-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }
    )
  }, { scope: containerRef })

  const isLoading = activeTab === 'saved' ? savedJobsDetails === undefined : status === 'LoadingFirstPage'

  return (
    <div ref={containerRef} className="max-w-7xl mx-auto px-4 md:px-8 py-6 relative">
      
      {/* Primary Tabs Navigation */}
      <div className="flex items-center gap-6 border-b border-white/[0.06] mb-0 shrink-0">
        <button 
          onClick={() => router.push('/results')}
          suppressHydrationWarning={true}
          className={`text-sm pb-3 -mb-[2px] cursor-pointer transition-all font-sans ${
            activeTab === 'opportunities' 
              ? 'font-bold text-white border-b-2 border-[#5b73ff]' 
              : 'font-semibold text-white/40 hover:text-white/70'
          }`}
        >
          Opportunities
        </button>
        <button 
          onClick={() => router.push('/results?tab=saved')}
          suppressHydrationWarning={true}
          className={`text-sm pb-3 -mb-[2px] cursor-pointer transition-all font-sans ${
            activeTab === 'saved' 
              ? 'font-bold text-white border-b-2 border-[#5b73ff]' 
              : 'font-semibold text-white/40 hover:text-white/70'
          }`}
        >
          Saved Jobs
        </button>
      </div>

      {/* Sub-tabs for Opportunities */}
      {activeTab === 'opportunities' && (
        <div className="flex items-center gap-1 mt-3 mb-6">
          {(['all', 'internships', 'jobs'] as const).map(sub => (
            <button
              key={sub}
              onClick={() => {
                setOpportunitySubTab(sub)
                router.push(sub === 'all' ? '/results' : `/results?tab=${sub}`)
              }}
              suppressHydrationWarning={true}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                opportunitySubTab === sub
                  ? 'bg-[#5b73ff]/20 border border-[#5b73ff]/40 text-[#8b9fff]'
                  : 'text-white/35 hover:text-white/60 border border-transparent'
              }`}
            >
              {sub === 'all' ? 'All' : sub === 'internships' ? 'Internships' : 'Full-time Jobs'}
            </button>
          ))}
        </div>
      )}
      {activeTab === 'saved' && <div className="mb-6" />}

      {/* Header Panel */}
      <div className="results-header flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            {activeTab === 'saved' ? 'Saved Jobs' : opportunitySubTab === 'internships' ? 'Internships' : opportunitySubTab === 'jobs' ? 'Full-time Jobs' : 'Opportunities'}
          </h1>
          <p className="text-white/40 text-xs mt-1">
            {activeTab === 'saved' ? savedJobsList.length : results.length} listings · Sorted by best resume match
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeRun && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#f59e0b]/20 bg-[#f59e0b]/5 text-xs text-[#f59e0b] font-mono font-bold animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Ingesting new jobs...
            </div>
          )}

          {matchingStatus === 'running' && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#00c781]/20 bg-[#00c781]/5 text-xs text-[#00c781] font-mono font-bold animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Matching...
            </div>
          )}

          <button 
            onClick={() => window.location.reload()}
            suppressHydrationWarning={true}
            className="flex items-center gap-1.5 px-4 py-2 border border-white/[0.07] rounded-xl text-white/80 bg-white/[0.02] hover:bg-white/[0.06] transition-colors font-semibold text-xs shadow-sm cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-white/40" />
            Refresh
          </button>

          <button
            onClick={() => setShowFilters(p => !p)}
            suppressHydrationWarning={true}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs border font-medium
                        transition-all ${showFilters
                          ? 'border-white/20 text-white bg-white/[0.06]'
                          : 'border-white/[0.07] text-white/45 hover:border-white/15'
                        }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>

          {/* Sort selection */}
          <div className="flex items-center bg-white/[0.02] border border-white/[0.07] rounded-xl overflow-hidden">
            {(['match', 'newest', 'company'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                suppressHydrationWarning={true}
                className={`px-4 py-2.5 text-xs font-semibold transition-all capitalize cursor-pointer ${
                  sortBy === s ? 'bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-white' : 'text-white/40 hover:text-white/70'
                }`}
              >
                {s === 'match' ? 'Match Fit' : s === 'newest' ? 'Newest' : 'Company Name'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Wave Countdown Banner */}
      <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 flex items-center gap-3 mb-6 shadow-sm">
        <svg className="w-5 h-5 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
        </svg>
        <span className="text-white/70 text-xs font-semibold">Next wave in</span>
        <div className="flex items-center gap-1.5 ml-1 font-mono text-xs">
          <span className="bg-white/[0.05] text-white px-2 py-0.5 rounded font-bold">{timeRemaining.hours.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-white/30 font-sans font-bold">H</span>
          <span className="text-white/20">:</span>
          <span className="bg-white/[0.05] text-white px-2 py-0.5 rounded font-bold">{timeRemaining.minutes.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-white/30 font-sans font-bold">M</span>
          <span className="text-white/20">:</span>
          <span className="bg-white/[0.05] text-white px-2 py-0.5 rounded font-bold">{timeRemaining.seconds.toString().padStart(2, '0')}</span>
          <span className="text-[10px] text-white/30 font-sans font-bold">S</span>
        </div>
      </div>

      {/* 3. How This Board Works Box */}
      <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 mb-6 shadow-sm backdrop-blur-xl">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-white/40" />
          <h3 className="font-bold text-sm text-white">How this board works</h3>
        </div>
        <p className="text-white/60 text-xs leading-relaxed mb-6">
          We pull AI-enriched listings directly from <strong className="text-white/80">170,000+ employer career sites & ATS</strong> — not aggregated job boards. Everything is ranked deterministically by your profile match score. Refreshed <strong className="text-white/80">hourly</strong>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 border-b border-white/[0.05] pb-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-white/[0.02] rounded-xl border border-white/[0.05] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-white/60" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white/80 mb-0.5">4-Hour refresh</h4>
              <p className="text-[11px] text-white/40 leading-normal">New waves synced 6x daily from 120k+ orgs</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-white/[0.02] rounded-xl border border-white/[0.05] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white/60" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white/80 mb-0.5">Direct source</h4>
              <p className="text-[11px] text-white/40 leading-normal">Apply on the employer&apos;s own career site — no middleman</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-white/[0.02] rounded-xl border border-white/[0.05] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-white/60" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white/80 mb-0.5">Intelligent Matching</h4>
              <p className="text-[11px] text-white/40 leading-normal">Deterministic matching with cached ATS compatibility metrics</p>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-white/20 font-medium font-mono">
          Sources include SimplifyJobs, JobSpy, Greenhouse, Lever, Workday, iCIMS, Ashby, BambooHR, SmartRecruiters, and 25+ more ATS platforms.
        </div>
      </div>

      {/* Main Grid Section */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        {/* Faceted Filters Sidebar */}
        {showFilters && (
          <aside className="w-full lg:w-64 flex-shrink-0 space-y-6 bg-[#0f0f0f]/60 border border-white/[0.05] p-5 rounded-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.05]">
              <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
                Faceted Filters
              </h3>
              <button
                onClick={clearAllFilters}
                className="flex items-center gap-1 text-[10px] text-white/30 hover:text-[#ff4545] transition-colors font-mono cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear All
              </button>
            </div>

            {/* Search Input */}
            <div>
              <label className="block text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-2 font-bold">
                Search Roles
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                <input
                  type="text"
                  placeholder="Title, company..."
                  value={filters.search}
                  onChange={e => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="w-full bg-white/[0.02] border border-white/[0.07] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-white/25 focus:border-[#5b73ff]/50 focus:outline-none transition-colors font-sans"
                />
              </div>
            </div>

            {/* Role Type Pills — hidden when sub-tab already filters by type */}
            {opportunitySubTab === 'all' && (
            <div>
              <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3.5 font-bold">
                Role Type
              </p>
              <div className="space-y-2">
                {['All', 'Internship', 'New Grad', 'Full-Time', 'Contract'].map(type => {
                  const active = selectedEmploymentTypes.has(type)
                  return (
                    <button
                      key={type}
                      onClick={() => toggleEmploymentFilter(type)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer ${
                        active
                          ? 'border-[#5b73ff]/40 bg-[#5b73ff]/10 text-white font-bold'
                          : 'border-white/[0.05] text-white/35 hover:border-white/10 bg-white/[0.01]'
                      }`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-[#5b73ff]' : 'bg-white/20'}`} />
                      <span>{type}</span>
                    </button>
                  )
                })}
              </div>
            </div>
            )}

            {/* Remote Status */}
            <div>
              <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3.5 font-bold">
                Work Type
              </p>
              <div className="space-y-2">
                {(['remote', 'hybrid', 'onsite'] as RemoteStatusType[]).map(r => {
                  const active = filters.remoteStatus.has(r)
                  return (
                    <button
                      key={r}
                      onClick={() => toggleFilter('remoteStatus', r)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer ${
                        active
                          ? 'border-[#38bdf8]/40 bg-[#38bdf8]/10 text-white'
                          : 'border-white/[0.05] text-white/35 hover:border-white/10 bg-white/[0.01]'
                      }`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-[#38bdf8]' : 'bg-white/20'}`} />
                      <span className="capitalize">{r}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ATS Platforms */}
            <div>
              <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3.5 font-bold">
                ATS Platform
              </p>
              <div className="space-y-2">
                {(['greenhouse', 'lever', 'ashby', 'workday'] as ATSPlatformType[]).map(p => {
                  const active = filters.atsPlatform.has(p)
                  const colors = { greenhouse: '#00c781', lever: '#5b73ff', ashby: '#f59e0b', workday: '#ff6b35' }
                  return (
                    <button
                      key={p}
                      onClick={() => toggleFilter('atsPlatform', p)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer"
                      style={{
                        background: active ? `${colors[p]}10` : 'rgba(255,255,255,0.01)',
                        borderColor: active ? `${colors[p]}35` : 'rgba(255,255,255,0.05)',
                        color: active ? colors[p] : 'rgba(255,255,255,0.35)'
                      }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" 
                           style={{ background: active ? colors[p] : 'rgba(255,255,255,0.2)' }} />
                      <span className="capitalize">{p}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>
        )}

        {/* Results Job Board Cards list */}
        <div className="flex-1 w-full space-y-4">
          {isLoading ? (
            // Skeleton Loading States
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/5 rounded-xl" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-white/5 rounded w-1/3" />
                    <div className="h-3 bg-white/5 rounded w-1/4" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="h-5 bg-white/5 rounded w-16" />
                  <div className="h-5 bg-white/5 rounded w-20" />
                </div>
                <div className="h-10 bg-white/5 rounded w-full mt-2" />
              </div>
            ))
          ) : processedJobs.length === 0 ? (
            <div className="bg-[#0f0f0f]/30 border border-white/[0.05] p-20 rounded-2xl text-center backdrop-blur-sm">
              <p className="font-display text-2xl font-bold text-white/50 mb-2">
                No jobs found
              </p>
              <p className="text-sm text-white/25 mb-6 font-mono">
                Try expanding your search query or loosening faceted filters.
              </p>
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 bg-[#5b73ff] text-white text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity cursor-pointer font-sans"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {/* Job Cards */}
              <div className="space-y-4">
                {processedJobs.map((item: any, idx) => (
                  <JobCard
                    key={item._id}
                    job={item}
                    index={idx}
                    onSave={handleSave}
                    saved={savedJobIds.includes(item._id)}
                    match={item.match}
                  />
                ))}
              </div>

              {/* Infinite Scroll Trigger Element */}
              {activeTab !== 'saved' && status === 'CanLoadMore' && (
                <div ref={observerRef} className="flex justify-center py-6">
                  <div className="flex items-center gap-2 text-white/40 text-xs font-mono">
                    <RotateCw className="w-4 h-4 animate-spin text-[#5b73ff]" />
                    Loading more matches...
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ResultsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
        <span className="ml-3 text-sm text-white/50 font-mono">Loading board...</span>
      </div>
    }>
      <ResultsPageContent />
    </Suspense>
  )
}
