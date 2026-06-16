'use client'

import { useRef, useState, useCallback, useMemo, useEffect } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation, usePaginatedQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { JobCard } from '@/components/jobs/JobCard'
import { SlidersHorizontal, Search, Trash2, ArrowLeft, ArrowRight, RotateCw, Sparkles, Loader2 } from 'lucide-react'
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
  const [showFilters, setShowFilters] = useState(true)
  const [page, setPage] = useState(0)
  const pageSize = 10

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

  const clearAllFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setPage(0)
  }

  useGSAP(() => {
    gsap.fromTo('.results-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }
    )
  }, { scope: containerRef })

  const isLoading = status === 'LoadingFirstPage'

  return (
    <div ref={containerRef} className="max-w-7xl mx-auto px-4 md:px-8 py-6">
      
      {/* Header Panel */}
      <div className="results-header flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs text-[#5b73ff] font-mono uppercase tracking-[0.15em] mb-2 font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            ATLAS Intelligence Matching
          </p>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Job Board
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {matchingStatus === 'running' && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#00c781]/20 bg-[#00c781]/5 text-xs text-[#00c781] font-mono font-bold animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Matching...
            </div>
          )}

          <button
            onClick={() => setShowFilters(p => !p)}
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
            {(['newest', 'company'] as const).map(s => (
              <button
                key={s}
                onClick={() => {
                  setSortBy(s)
                  setPage(0)
                }}
                className={`px-4 py-2.5 text-xs font-semibold transition-all capitalize ${
                  sortBy === s ? 'bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-white' : 'text-white/40 hover:text-white/70'
                }`}
              >
                {s === 'newest' ? 'Newest' : 'Company Name'}
              </button>
            ))}
          </div>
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
                className="flex items-center gap-1 text-[10px] text-white/30 hover:text-[#ff4545] transition-colors font-mono"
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
                  className="w-full bg-white/[0.02] border border-white/[0.07] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-white/25 focus:border-[#5b73ff]/50 focus:outline-none transition-colors"
                />
              </div>
            </div>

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
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border ${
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

            {/* Experience Level */}
            <div>
              <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3.5 font-bold">
                Experience Level
              </p>
              <div className="space-y-2">
                {(['intern', 'entry'] as ExperienceLevelType[]).map(e => {
                  const active = filters.experienceLevel.has(e)
                  return (
                    <button
                      key={e}
                      onClick={() => toggleFilter('experienceLevel', e)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border ${
                        active
                          ? 'border-[#a78bfa]/40 bg-[#a78bfa]/10 text-white'
                          : 'border-white/[0.05] text-white/35 hover:border-white/10 bg-white/[0.01]'
                      }`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-[#a78bfa]' : 'bg-white/20'}`} />
                      <span className="capitalize">{e === 'entry' ? 'New Grad / Entry' : 'Internship'}</span>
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
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all text-left border"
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
              <p className="text-sm text-white/25 mb-6">
                Try expanding your search query or loosening faceted filters.
              </p>
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 bg-[#5b73ff] text-white text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {/* Job Cards */}
              <div className="space-y-3">
                {processedJobs.map((job, idx) => (
                  <JobCard
                    key={job._id}
                    job={job}
                    index={idx}
                    onSave={handleSave}
                    saved={savedJobIds.includes(job._id)}
                    match={matchMap[job._id]}
                  />
                ))}
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center justify-between pt-4 border-t border-white/[0.05] mt-6">
                <div className="text-xs text-white/30 font-mono">
                  Showing page <span className="text-white/60">{page + 1}</span> of <span className="text-white/60">{totalPages}</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevPage}
                    disabled={!hasPrev}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border border-white/[0.07] text-white/45 bg-white/[0.01] hover:text-white hover:border-white/20 transition-all disabled:opacity-30 disabled:pointer-events-none font-mono"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>

                  <button
                    onClick={handleNextPage}
                    disabled={!hasNext}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs border border-white/[0.07] text-white/45 bg-white/[0.01] hover:text-white hover:border-white/20 transition-all disabled:opacity-30 disabled:pointer-events-none font-mono"
                  >
                    Next
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  
                  {status === 'LoadingMore' && (
                    <RotateCw className="w-3.5 h-3.5 text-white/30 animate-spin" />
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
