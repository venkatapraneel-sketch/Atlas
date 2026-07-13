'use client'

import { useRef, useState, useCallback, useMemo, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation } from '@/lib/convex-supabase-mock'
import { useAuth } from "@/components/auth/custom-auth"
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
  sponsorsVisa: boolean | null  // null = show all, true = only visa sponsors
  disciplines: Set<string>
}

const DEFAULT_FILTERS: Filters = {
  search: '',
  remoteStatus: new Set(),
  experienceLevel: new Set(),
  atsPlatform: new Set(),
  sponsorsVisa: null,
  disciplines: new Set(),
}

function ResultsPageContent() {
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<HTMLDivElement>(null)
  const auth = useAuth()
  const userId = auth.userId
  const getToken = auth.getToken
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')

  // Saved / bookmarked jobs sync
  const savedJobIds = (useQuery(api.jobs.getSavedIds, { userId: userId ?? '' }) ?? []) as string[]
  const savedJobsDetails = useQuery(api.jobs.listSavedJobs, { userId: userId ?? '' })
  const savedJobsList = (savedJobsDetails ?? []) as any[]
  const saveJob = useMutation(api.jobs.saveJob)
  const unsaveJob = useMutation(api.jobs.unsaveJob)

  // Tab states: 'opportunities' | 'saved'
  const [activeTab, setActiveTab] = useState<'opportunities' | 'saved'>('opportunities')

  // Unified Board Employment Type Filters (manual facet)
  const [selectedEmploymentTypes, setSelectedEmploymentTypes] = useState<Set<string>>(new Set(['All']))

  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  useEffect(() => {
    if (typeof window === 'undefined') return
    const checkTheme = () => {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    }
    const observer = new MutationObserver(checkTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    checkTheme()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (tabParam === 'saved') {
      setActiveTab('saved')
    } else if (tabParam === 'internships') {
      setActiveTab('opportunities')
      setSelectedEmploymentTypes(new Set(['Internship']))
    } else if (tabParam === 'jobs') {
      setActiveTab('opportunities')
      setSelectedEmploymentTypes(new Set(['New Grad', 'Full-Time', 'Contract']))
    } else {
      setActiveTab('opportunities')
      setSelectedEmploymentTypes(new Set(['All']))
    }
  }, [tabParam])

  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState<'match' | 'newest' | 'company'>('match')
  const [showFilters, setShowFilters] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 25

  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })
  const [nextRunTime, setNextRunTime] = useState<number | null>(null)

  // Fetch actual scheduled next run time from FastAPI
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const token = (await getToken()) || 'bypass-token-for-testing'
        if (!token) return
        const res = await fetchWithAuth('/pipeline/status', token)
        if (res && res.next_run_time && res.next_run_time > 0) {
          setNextRunTime(res.next_run_time * 1000)
        }
      } catch (err) {
        console.error("Failed to fetch pipeline status on results page:", err)
      }
    }
    fetchStatus()
    const interval = setInterval(fetchStatus, 30000) // update every 30 seconds
    return () => clearInterval(interval)
  }, [getToken])

  const triggerSync = useCallback(async () => {
    try {
      const token = (await getToken()) || 'bypass-token-for-testing'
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
      let diff = 0
      if (nextRunTime && nextRunTime > now) {
        diff = nextRunTime - now
      } else {
        const msIn4Hours = 4 * 60 * 60 * 1000
        const nextBoundary = Math.ceil(now / msIn4Hours) * msIn4Hours
        diff = Math.max(0, nextBoundary - now)
      }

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
  }, [triggerSync, nextRunTime])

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

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search)
      if (urlParams.get('skipOnboarding') === 'true' || urlParams.get('skip') === 'true') {
        localStorage.setItem('skipOnboarding', 'true')
        sessionStorage.setItem('skipOnboarding', 'true')
      }
    }

    const isBypassed =
      (typeof window !== 'undefined') &&
      (localStorage.getItem('skipOnboarding') === 'true' ||
       sessionStorage.getItem('skipOnboarding') === 'true')

    if (isBypassed) {
      return
    }

    if (profile === null && draftProfile === null && userId) {
      router.push('/onboarding')
    }
  }, [profile, draftProfile, userId, router])

  const activeRun = useQuery(api.ingestionRuns.getActive)

  // Map filters for Convex query arguments — merge sub-tab filter with manual facet
  const queryArgs = useMemo(() => {
    const remoteFilter = Array.from(filters.remoteStatus)
    const atsFilter = Array.from(filters.atsPlatform)
    const empFilter = Array.from(selectedEmploymentTypes).filter(t => t !== 'All')
    const disciplineFilter = Array.from(filters.disciplines)

    return {
      clerkId: userId || undefined,
      remoteStatus: remoteFilter.length > 0 ? remoteFilter : undefined,
      atsPlatform: atsFilter.length > 0 ? atsFilter : undefined,
      employmentType: empFilter.length > 0 ? empFilter : undefined,
      search: debouncedSearch || undefined,
      sponsorsVisa: filters.sponsorsVisa === true ? true : undefined,
      disciplines: disciplineFilter.length > 0 ? disciplineFilter : undefined,
    }
  }, [filters, selectedEmploymentTypes, userId, debouncedSearch])

  // Convex Query (ordered by matchScore desc on server side when sortBy === 'match'!)
  const queryResult = useQuery(
    api.matching.listJobsWithMatches,
    {
      ...queryArgs,
      paginationOpts: {
        numItems: ITEMS_PER_PAGE,
        cursor: String((currentPage - 1) * ITEMS_PER_PAGE)
      },
      sortBy: sortBy
    }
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

  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, filters.remoteStatus, filters.atsPlatform, filters.disciplines, selectedEmploymentTypes, sortBy, activeTab])

  // Manual matching trigger (no longer auto-fires — user clicks "Run Matching")
  const runMatchingEngine = useCallback(async () => {
    if (!activeProfile?.resumeId || matchingStatus === 'running') return
    setMatchingStatus('running')
    try {
      const token = (await getToken()) || 'bypass-token-for-testing'
      await runMatch(token, {
        resumeId: activeProfile.resumeId,
        jobIds: []
      })
      setMatchingStatus('success')
    } catch (err) {
      console.error('Error running bulk match:', err)
      setMatchingStatus('failed')
    }
  }, [activeProfile, getToken, matchingStatus])

  // Calculate total counts and page limits
  const totalCount = useMemo(() => {
    if (activeTab === 'saved') {
      if (debouncedSearch) {
        const s = debouncedSearch.toLowerCase()
        return savedJobsList.filter((j: any) => 
          j.title.toLowerCase().includes(s) || 
          j.company.toLowerCase().includes(s)
        ).length
      }
      return savedJobsList.length
    }
    return queryResult?.totalCount ?? 0
  }, [queryResult, savedJobsList, activeTab, debouncedSearch])

  const totalPages = useMemo(() => {
    return Math.ceil(totalCount / ITEMS_PER_PAGE)
  }, [totalCount])

  // Client-side sorting & filters for processed view
  const processedJobs = useMemo(() => {
    if (activeTab === 'saved') {
      let jobs = [...savedJobsList]
      
      // Client-side search filtering (only for saved jobs, query handles board search)
      if (debouncedSearch) {
        const s = debouncedSearch.toLowerCase()
        jobs = jobs.filter(j => 
          j.title.toLowerCase().includes(s) || 
          j.company.toLowerCase().includes(s)
        )
      }

      // Client-side sorting override if sortBy is newest or company
      if (sortBy === 'company') {
        jobs.sort((a, b) => a.company.localeCompare(b.company))
      } else if (sortBy === 'newest') {
        jobs.sort((a, b) => b.datePosted - a.datePosted)
      }
      
      // Client-side slice for saved page
      const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
      return jobs.slice(startIndex, startIndex + ITEMS_PER_PAGE)
    } else {
      return queryResult?.page ?? []
    }
  }, [queryResult, savedJobsList, activeTab, sortBy, debouncedSearch, currentPage])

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

  const toggleDisciplineFilter = (val: string) => {
    setFilters(prev => {
      const next = new Set(prev.disciplines)
      next.has(val) ? next.delete(val) : next.add(val)
      return { ...prev, disciplines: next }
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

  const isLoading = activeTab === 'saved' ? savedJobsDetails === undefined : queryResult === undefined

  const renderTopPaginationInfo = () => {
    if (totalCount === 0) return null

    const maxVisiblePages = 5
    let startPage = Math.max(1, currentPage - 2)
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1)
    }

    return (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-3 px-4 border border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-white/[0.01] rounded-2xl mb-4">
        <span className="text-xs text-slate-500 dark:text-white/45 font-mono">
          Page <span className="text-slate-800 dark:text-white font-bold">{currentPage}</span> of <span className="text-slate-800 dark:text-white font-bold">{totalPages}</span> &mdash; <span className="text-[#5b73ff] font-bold">{totalCount.toLocaleString()}</span> listings
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.05] text-slate-500 dark:text-white/50 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {startPage > 1 && (
            <>
              <button
                onClick={() => setCurrentPage(1)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === 1
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                1
              </button>
              {startPage > 2 && <span className="text-slate-400 dark:text-white/30 text-xs px-1 font-mono">...</span>}
            </>
          )}

          {Array.from({ length: endPage - startPage + 1 }).map((_, i) => {
            const pageNum = startPage + i
            return (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === pageNum
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                {pageNum}
              </button>
            )
          })}

          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <span className="text-slate-400 dark:text-white/30 text-xs px-1 font-mono">...</span>}
              <button
                onClick={() => setCurrentPage(totalPages)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === totalPages
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.05] text-slate-500 dark:text-white/50 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  const renderPagination = () => {
    if (totalPages <= 1) return null

    const pageNumbers = []
    const maxVisiblePages = 5

    let startPage = Math.max(1, currentPage - 2)
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1)
    }

    return (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-6 border border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-white/[0.01] rounded-2xl backdrop-blur-md mt-6">
        <span className="text-xs text-slate-500 dark:text-white/35 font-mono">
          Showing <span className="text-slate-700 dark:text-white/70 font-semibold">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to{" "}
          <span className="text-slate-700 dark:text-white/70 font-semibold">{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)}</span> of{" "}
          <span className="text-slate-700 dark:text-white/70 font-semibold">{totalCount}</span> results
        </span>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.05] text-slate-500 dark:text-white/50 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {startPage > 1 && (
            <>
              <button
                onClick={() => setCurrentPage(1)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === 1
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                1
              </button>
              {startPage > 2 && <span className="text-slate-400 dark:text-white/30 text-xs px-1 font-mono">...</span>}
            </>
          )}

          {Array.from({ length: endPage - startPage + 1 }).map((_, i) => {
            const pageNum = startPage + i
            return (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === pageNum
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                {pageNum}
              </button>
            )
          })}

          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <span className="text-slate-400 dark:text-white/30 text-xs px-1 font-mono">...</span>}
              <button
                onClick={() => setCurrentPage(totalPages)}
                className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                  currentPage === totalPages
                    ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-[#5b73ff] dark:text-white font-bold"
                    : "text-slate-500 dark:text-white/45 hover:text-slate-800 dark:hover:text-white/80 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.02]"
                }`}
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 dark:border-white/[0.05] text-slate-500 dark:text-white/50 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="max-w-full lg:max-w-6xl mx-auto px-4 md:px-6 py-6 relative">
      {/* Background ambient light effects */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[radial-gradient(circle,rgba(91,115,255,0.06),transparent_65%)] pointer-events-none -z-10 animate-pulse" />
      <div className="absolute bottom-1/3 left-10 w-[400px] h-[400px] bg-[radial-gradient(circle,rgba(168,85,247,0.04),transparent_60%)] pointer-events-none -z-10" />
      
      {/* Primary Tabs Navigation - Glassmorphic design */}
      <div className="flex items-center gap-6 border-b border-white/[0.06] mb-0 shrink-0">
        <button 
          onClick={() => {
            router.push('/results')
          }}
          suppressHydrationWarning={true}
          className={`text-sm pb-3 -mb-[2px] cursor-pointer transition-all font-sans relative ${
            activeTab === 'opportunities' 
              ? 'font-bold text-slate-900 dark:text-white border-b-2 border-[#5b73ff]' 
              : 'font-semibold text-slate-400 dark:text-white/40 hover:text-slate-600 dark:hover:text-white/70'
          }`}
        >
          Opportunities
        </button>
        <button 
          onClick={() => {
            router.push('/results?tab=saved')
          }}
          suppressHydrationWarning={true}
          className={`text-sm pb-3 -mb-[2px] cursor-pointer transition-all font-sans relative ${
            activeTab === 'saved' 
              ? 'font-bold text-slate-900 dark:text-white border-b-2 border-[#5b73ff]' 
              : 'font-semibold text-slate-400 dark:text-white/40 hover:text-slate-600 dark:hover:text-white/70'
          }`}
        >
          Saved Jobs
        </button>
      </div>

      {/* Header Panel */}
      <div className="results-header flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 mt-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight bg-gradient-to-r from-neutral-900 to-neutral-700 dark:from-white dark:to-white/70 bg-clip-text text-transparent">
            {activeTab === 'saved' ? 'Saved Jobs' : 'Opportunities'}
          </h1>
          <p className="text-slate-500 dark:text-white/40 text-xs mt-1 font-mono">
            {totalCount} listings · Sorted by best resume match
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeRun && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#f59e0b]/20 bg-[#f59e0b]/5 text-xs text-[#f59e0b] font-mono font-bold animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.1)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Ingesting new jobs...
            </div>
          )}

          {/* Manual Match Button */}
          {activeProfile?.resumeId && matchingStatus !== 'running' && (
            <button
              onClick={runMatchingEngine}
              suppressHydrationWarning={true}
              className="flex items-center gap-1.5 px-4.5 py-2.5 border border-[#5b73ff]/30 rounded-xl text-[#5b73ff] bg-[#5b73ff]/5 hover:bg-[#5b73ff]/10 active:scale-95 transition-all font-semibold text-xs shadow-md shadow-[#5b73ff]/5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {matchingStatus === 'success' ? 'Re-Match All' : matchingStatus === 'failed' ? 'Retry Match' : 'Run AI Matching'}
            </button>
          )}

          {matchingStatus === 'running' && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#00c781]/20 bg-[#00c781]/5 text-xs text-[#00c781] font-mono font-bold animate-pulse shadow-[0_0_15px_rgba(0,199,129,0.1)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Matching jobs to resume...
            </div>
          )}

          <button 
            onClick={() => window.location.reload()}
            suppressHydrationWarning={true}
            className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 dark:border-white/[0.07] rounded-xl text-slate-700 dark:text-white/80 bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] active:scale-95 transition-all font-semibold text-xs shadow-sm cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400 dark:text-white/40" />
            Refresh
          </button>

          <button
            onClick={() => setShowFilters(p => !p)}
            suppressHydrationWarning={true}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs border font-medium active:scale-95 cursor-pointer
                        transition-all ${showFilters
                          ? 'border-[#5b73ff]/30 text-[#5b73ff] bg-[#5b73ff]/10 shadow-[0_0_15px_rgba(91,115,255,0.15)]'
                          : 'border-slate-200 dark:border-white/[0.07] text-slate-500 dark:text-white/45 hover:border-slate-300 dark:hover:border-white/15'
                        }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>

          {/* Sort selection */}
          <div className="flex items-center bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.07] rounded-xl overflow-hidden p-0.5">
            {(['match', 'newest', 'company'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                suppressHydrationWarning={true}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all capitalize cursor-pointer ${
                  sortBy === s ? 'bg-[#5b73ff] text-white shadow-md shadow-[#5b73ff]/20' : 'text-slate-400 dark:text-white/40 hover:text-slate-600 dark:hover:text-white/70'
                }`}
              >
                {s === 'match' ? 'Match Fit' : s === 'newest' ? 'Newest' : 'Company'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Wave Countdown Banner */}
      <div className="bg-amber-500/10 dark:bg-[#120f0a] border border-amber-500/20 dark:border-[#f59e0b]/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 shadow-lg shadow-amber-500/5 dark:shadow-[#f59e0b]/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 dark:bg-[#f59e0b]/10 flex items-center justify-center border border-amber-500/30 dark:border-[#f59e0b]/20 text-amber-700 dark:text-[#f59e0b] shrink-0 animate-pulse">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-amber-950 dark:text-white leading-none">Automated Sync System</h4>
            <p className="text-[10px] text-amber-800/60 dark:text-white/40 font-mono mt-1">Fetching live roles directly from 170,000+ career sites</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5 bg-amber-500/5 dark:bg-black/40 border border-amber-500/10 dark:border-white/[0.04] px-4 py-2 rounded-xl">
          <span className="text-amber-800/70 dark:text-white/50 text-[10px] font-mono tracking-wider font-bold">NEXT PIPELINE RUN:</span>
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span className="bg-amber-500/15 dark:bg-white/5 text-amber-700 dark:text-[#f59e0b] px-2 py-0.5 rounded border border-amber-500/20 dark:border-white/[0.05] font-bold">{timeRemaining.hours.toString().padStart(2, '0')}</span>
            <span className="text-[9px] text-amber-800/50 dark:text-white/30 font-sans font-bold">H</span>
            <span className="text-amber-800/20 dark:text-white/20">:</span>
            <span className="bg-amber-500/15 dark:bg-white/5 text-amber-700 dark:text-[#f59e0b] px-2 py-0.5 rounded border border-amber-500/20 dark:border-white/[0.05] font-bold">{timeRemaining.minutes.toString().padStart(2, '0')}</span>
            <span className="text-[9px] text-amber-800/50 dark:text-white/30 font-sans font-bold">M</span>
            <span className="text-amber-800/20 dark:text-white/20">:</span>
            <span className="bg-amber-500/15 dark:bg-white/5 text-amber-700 dark:text-[#f59e0b] px-2 py-0.5 rounded border border-amber-500/20 dark:border-white/[0.05] font-bold">{timeRemaining.seconds.toString().padStart(2, '0')}</span>
            <span className="text-[9px] text-amber-800/50 dark:text-white/30 font-sans font-bold">S</span>
          </div>
        </div>
      </div>

      {/* 3. How This Board Works Box */}
      <div className="bg-gradient-to-br from-slate-50 to-slate-100/50 dark:from-[#0c0c0e]/80 dark:to-[#08080a]/90 border border-slate-200 dark:border-white/[0.05] rounded-2xl p-6 mb-6 shadow-xl backdrop-blur-xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#5b73ff]/2 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-lg bg-slate-200/50 dark:bg-white/5 flex items-center justify-center border border-slate-300 dark:border-white/10">
            <Info className="w-3.5 h-3.5 text-slate-600 dark:text-white/60" />
          </div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">System Architecture Overview</h3>
        </div>
        <p className="text-slate-500 dark:text-white/50 text-xs leading-relaxed mb-6 font-light max-w-4xl">
          ATLAS bypasses aggregators to communicate directly with underlying ATS APIs. We normalize job requirements (experience, salary, visa, skills) using lightweight classification engines, generating direct compatibility scores for your profile.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6 border-b border-slate-200 dark:border-white/[0.05] pb-6">
          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.03] bg-white dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 transition-colors">
            <div className="w-9 h-9 bg-purple-500/10 rounded-xl border border-purple-500/20 flex items-center justify-center shrink-0 text-[#a78bfa]">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 dark:text-white/80 mb-0.5">Continuous Syncing</h4>
              <p className="text-[11px] text-slate-500 dark:text-white/40 leading-normal font-light">New jobs gathered 6x daily from Greenhouse, Lever, Ashby, Workday</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.03] bg-white dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 transition-colors">
            <div className="w-9 h-9 bg-emerald-500/10 rounded-xl border border-emerald-500/20 flex items-center justify-center shrink-0 text-[#00c781]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 dark:text-white/80 mb-0.5">Clean Application Links</h4>
              <p className="text-[11px] text-slate-500 dark:text-white/40 leading-normal font-light">Direct connection to target company hiring queues — zero trackers</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.03] bg-white dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 transition-colors">
            <div className="w-9 h-9 bg-blue-500/10 rounded-xl border border-blue-500/20 flex items-center justify-center shrink-0 text-[#3b82f6]">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800 dark:text-white/80 mb-0.5">Compatibility Matrix</h4>
              <p className="text-[11px] text-slate-500 dark:text-white/40 leading-normal font-light">Automated breakdown comparing skills, projects, and degree targets</p>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 dark:text-white/25 font-semibold font-mono tracking-wide">
          Supported Platforms: Greenhouse, Lever, Ashby, Workday, iCIMS, SmartRecruiters, Bullhorn, Avature, Dayforce.
        </div>
      </div>

      {/* Main Grid Section */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        {/* Faceted Filters Sidebar */}
        {showFilters && (
          <aside className="w-full lg:w-60 flex-shrink-0 space-y-6 bg-white dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] p-5 rounded-2xl backdrop-blur-xl shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#5b73ff]/2 rounded-full blur-2xl pointer-events-none -z-10" />
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.05]">
              <h3 className="text-xs font-bold font-mono text-slate-500 dark:text-white/50 uppercase tracking-wider">
                Faceted Filters
              </h3>
              <button
                onClick={clearAllFilters}
                className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-white/30 hover:text-[#ff4545] transition-colors font-mono cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3 h-3" />
                Clear All
              </button>
            </div>

            {/* Search Input */}
            <div>
              <label className="block text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-2 font-bold">
                Search Roles
              </label>
              <div className="relative focus-within:shadow-[0_0_15px_rgba(91,115,255,0.1)] rounded-xl transition-all">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-white/20" />
                <input
                  type="text"
                  placeholder="Title, company..."
                  value={filters.search}
                  onChange={e => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.07] rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/25 focus:border-[#5b73ff]/50 focus:outline-none transition-colors font-sans"
                />
              </div>
            </div>

            {/* Role Type Pills */}
            <div>
              <p className="text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-3 font-bold">
                Role Type
              </p>
              <div className="space-y-1.5">
                {['All', 'Internship', 'New Grad', 'Full-Time', 'Contract'].map(type => {
                  const active = selectedEmploymentTypes.has(type)
                  return (
                    <button
                      key={type}
                      onClick={() => toggleEmploymentFilter(type)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer active:scale-[0.98] ${
                        active
                          ? 'border-[#5b73ff]/40 bg-[#5b73ff]/10 text-[#5b73ff] dark:text-white font-bold'
                          : 'border-slate-200 dark:border-white/[0.04] text-slate-500 dark:text-white/40 hover:border-slate-300 dark:hover:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] hover:text-slate-700 dark:hover:text-white/60'
                      }`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-[#5b73ff] shadow-[0_0_8px_#5b73ff]' : 'bg-slate-300 dark:bg-white/20'}`} />
                      <span>{type}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Remote Status */}
            <div>
              <p className="text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-3 font-bold">
                Work Type
              </p>
              <div className="space-y-1.5">
                {(['remote', 'hybrid', 'onsite'] as RemoteStatusType[]).map(r => {
                  const active = filters.remoteStatus.has(r)
                  const colors = { remote: '#38bdf8', hybrid: '#a78bfa', onsite: '#eab308' }
                  return (
                    <button
                      key={r}
                      onClick={() => toggleFilter('remoteStatus', r)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer active:scale-[0.98]`}
                      style={{
                        borderColor: active ? `${colors[r]}40` : (theme === 'light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'),
                        backgroundColor: active ? `${colors[r]}10` : (theme === 'light' ? 'rgba(0,0,0,0.01)' : 'rgba(255,255,255,0.01)'),
                        color: active ? (theme === 'light' ? '#0f172a' : '#ffffff') : (theme === 'light' ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.4)'),
                        fontWeight: active ? 'bold' : 'normal'
                      }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: active ? colors[r] : (theme === 'light' ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)') }} />
                      <span className="capitalize">{r}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ATS Platforms */}
            <div>
              <p className="text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-3 font-bold">
                ATS Platform
              </p>
              <div className="space-y-1.5">
                {(['greenhouse', 'lever', 'ashby', 'workday'] as ATSPlatformType[]).map(p => {
                  const active = filters.atsPlatform.has(p)
                  const colors = { greenhouse: '#00c781', lever: '#5b73ff', ashby: '#f59e0b', workday: '#ff6b35' }
                  return (
                    <button
                      key={p}
                      onClick={() => toggleFilter('atsPlatform', p)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer active:scale-[0.98]"
                      style={{
                        background: active ? `${colors[p]}10` : (theme === 'light' ? 'rgba(0,0,0,0.01)' : 'rgba(255,255,255,0.01)'),
                        borderColor: active ? `${colors[p]}35` : (theme === 'light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'),
                        color: active ? (theme === 'light' ? '#0f172a' : '#ffffff') : (theme === 'light' ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.4)'),
                        fontWeight: active ? 'bold' : 'normal'
                      }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" 
                           style={{ background: active ? colors[p] : (theme === 'light' ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)') }} />
                      <span className="capitalize">{p}</span>
                     </button>
                  )
                })}
              </div>
            </div>

            {/* Discipline Category */}
            <div>
              <p className="text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-3 font-bold">
                Discipline
              </p>
              <div className="space-y-1.5">
                {[
                  'Computer Science / Software',
                  'Electrical Engineering',
                  'Mechanical Engineering',
                  'Civil Engineering',
                  'Aerospace / Aeronautical',
                  'Chemical Engineering'
                ].map(d => {
                  const active = filters.disciplines.has(d)
                  const disciplineColors: Record<string, string> = {
                    'Computer Science / Software': '#a855f7',
                    'Electrical Engineering': '#eab308',
                    'Mechanical Engineering': '#06b6d4',
                    'Civil Engineering': '#10b981',
                    'Aerospace / Aeronautical': '#3b82f6',
                    'Chemical Engineering': '#ec4899',
                  }
                  const color = disciplineColors[d] || '#5b73ff'
                  return (
                    <button
                      key={d}
                      onClick={() => toggleDisciplineFilter(d)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border cursor-pointer active:scale-[0.98]"
                      style={{
                        borderColor: active ? `${color}40` : (theme === 'light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'),
                        backgroundColor: active ? `${color}10` : (theme === 'light' ? 'rgba(0,0,0,0.01)' : 'rgba(255,255,255,0.01)'),
                        color: active ? (theme === 'light' ? '#0f172a' : '#ffffff') : (theme === 'light' ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.4)'),
                        fontWeight: active ? 'bold' : 'normal'
                      }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: active ? color : (theme === 'light' ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)') }} />
                      <span className="truncate">{d.replace('Engineering', 'Eng')}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Visa Sponsorship Filter */}
            <div>
              <p className="text-[10px] text-slate-500 dark:text-white/35 font-mono uppercase tracking-[0.12em] mb-3 font-bold">
                Visa Sponsorship
              </p>
              <div className="space-y-1.5">
                <button
                  onClick={() => setFilters(prev => ({ ...prev, sponsorsVisa: prev.sponsorsVisa === true ? null : true }))}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-all text-left border cursor-pointer active:scale-[0.98] ${
                    filters.sponsorsVisa === true
                      ? 'border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981] dark:text-white font-bold'
                      : 'border-slate-200 dark:border-white/[0.04] text-slate-500 dark:text-white/40 hover:border-slate-300 dark:hover:border-white/10 bg-slate-50/50 dark:bg-white/[0.01]'
                  }`}
                >
                  <span className="text-sm">🛂</span>
                  <span>H1B / OPT Sponsors Only</span>
                </button>
              </div>
              {filters.sponsorsVisa === true && (
                <p className="text-[9px] text-[#10b981]/70 mt-2 font-mono leading-relaxed bg-[#10b981]/5 border border-[#10b981]/15 p-2 rounded-lg">
                  Showing companies with verified immigration sponsorship records.
                </p>
              )}
            </div>
          </aside>
        )}

        {/* Results Job Board Cards list */}
        <div className="flex-1 w-full space-y-4">
          {isLoading ? (
            // Skeleton Loading States
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.05] p-6 rounded-2xl space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 bg-slate-100 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/5" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-100 dark:bg-white/5 rounded w-1/3" />
                    <div className="h-3 bg-slate-100 dark:bg-white/5 rounded w-1/4" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="h-5 bg-slate-100 dark:bg-white/5 rounded w-16" />
                  <div className="h-5 bg-slate-100 dark:bg-white/5 rounded w-20" />
                </div>
                <div className="h-10 bg-slate-100 dark:bg-white/5 rounded w-full mt-2" />
              </div>
            ))
          ) : processedJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#0c0c0e]/40 border border-slate-200 dark:border-white/[0.05] p-20 rounded-2xl text-center backdrop-blur-md">
              <p className="font-display text-xl font-bold text-slate-400 dark:text-white/50 mb-2">
                No matching jobs found
              </p>
              <p className="text-xs text-slate-400 dark:text-white/25 mb-6 font-mono">
                Try expanding your search query or adjusting your filters.
              </p>
              <button
                onClick={clearAllFilters}
                className="px-4.5 py-2.5 bg-[#5b73ff] text-white text-xs font-semibold rounded-xl hover:opacity-90 active:scale-95 transition-all cursor-pointer font-sans"
              >
                Reset Board Filters
              </button>
            </div>
          ) : (
            <>
              {renderTopPaginationInfo()}

              {/* Job Cards */}
              <div className="space-y-4">
                {processedJobs.map((item: any, idx: number) => (
                  <JobCard
                    key={item._id}
                    job={item}
                    index={idx}
                    onSave={handleSave}
                    saved={savedJobIds.includes(item._id)}
                    savedJobIds={savedJobIds}
                    match={item.match}
                    theme={theme}
                  />
                ))}
              </div>

              {renderPagination()}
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
        <span className="ml-3 text-sm text-slate-400 dark:text-white/50 font-mono">Loading board...</span>
      </div>
    }>
      <ResultsPageContent />
    </Suspense>
  )
}
