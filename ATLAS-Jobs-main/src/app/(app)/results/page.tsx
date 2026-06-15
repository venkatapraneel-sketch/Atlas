'use client'

import { useRef, useState, useCallback, useMemo } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { JobCard } from '@/components/jobs/JobCard'
import { ApplyModal } from '@/components/jobs/ApplyModal'
import { RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { MatchResult, Tier, LocationType, Difficulty } from '@/lib/types'
import { runMatching } from '@/lib/api'

// ── Filter types ──────────────────────────────────────────
interface Filters {
  tiers:         Set<Tier>
  locationTypes: Set<LocationType>
  difficulties:  Set<Difficulty>
  minScore:      number
}

const DEFAULT_FILTERS: Filters = {
  tiers:         new Set([1, 2, 3, 4, 5] as Tier[]),
  locationTypes: new Set(['remote', 'hybrid', 'onsite', 'unknown'] as LocationType[]),
  difficulties:  new Set(['easy', 'medium', 'hard', 'very_hard'] as Difficulty[]),
  minScore:      0,
}

// ── Filter sidebar ────────────────────────────────────────
function FilterPanel({
  filters, onChange,
}: {
  filters: Filters
  onChange: (f: Filters) => void
}) {
  const toggle = <T extends Tier | LocationType | Difficulty>(
    key: 'tiers' | 'locationTypes' | 'difficulties',
    val: T
  ) => {
    const next = new Set(filters[key] as Set<T>)
    next.has(val) ? next.delete(val) : next.add(val)
    onChange({ ...filters, [key]: next })
  }

  return (
    <aside className="w-56 flex-shrink-0 space-y-6">

      {/* Tier */}
      <div>
        <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
          Company Tier
        </p>
        <div className="space-y-1.5">
          {([1, 2, 3, 4, 5] as Tier[]).map(t => {
            const labels: Record<Tier, string> = { 1: 'FAANG', 2: 'Unicorn', 3: 'Enterprise', 4: 'Consulting', 5: 'Startup' }
            const colors: Record<Tier, string> = { 1: '#f59e0b', 2: '#5b73ff', 3: '#00c781', 4: '#a78bfa', 5: '#64748b' }
            const active = filters.tiers.has(t)
            return (
              <button
                key={t}
                onClick={() => toggle('tiers', t)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs
                           transition-all text-left"
                style={{
                  background: active ? `${colors[t]}12` : 'transparent',
                  border: `1px solid ${active ? `${colors[t]}30` : 'rgba(255,255,255,0.05)'}`,
                }}
              >
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                     style={{ background: active ? colors[t] : 'rgba(255,255,255,0.15)' }} />
                <span style={{ color: active ? colors[t] : 'rgba(255,255,255,0.4)' }}>
                  Tier {t} · {labels[t]}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Work type */}
      <div>
        <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
          Work Type
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(['remote', 'hybrid', 'onsite'] as LocationType[]).map(l => {
            const active = filters.locationTypes.has(l)
            return (
              <button
                key={l}
                onClick={() => toggle('locationTypes', l)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase
                            tracking-[0.07em] transition-all border ${
                  active
                    ? 'bg-white/[0.08] border-white/20 text-white'
                    : 'border-white/[0.05] text-white/25 hover:border-white/10'
                }`}
              >
                {l}
              </button>
            )
          })}
        </div>
      </div>

      {/* Min score */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em]">
            Min Match Score
          </p>
          <span className="text-[10px] font-mono text-white/50">
            {filters.minScore}%
          </span>
        </div>
        <input
          type="range"
          min={0} max={95} step={5}
          value={filters.minScore}
          onChange={e => onChange({ ...filters, minScore: parseInt(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-[9px] text-white/20 font-mono mt-1">
          <span>0%</span><span>50%</span><span>95%</span>
        </div>
      </div>

      {/* Difficulty */}
      <div>
        <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
          Difficulty
        </p>
        <div className="space-y-1.5">
          {([
            { key: 'easy',      label: 'Easy',      color: '#00c781' },
            { key: 'medium',    label: 'Medium',    color: '#ff9500' },
            { key: 'hard',      label: 'Hard',      color: '#ff6b35' },
            { key: 'very_hard', label: 'Very Hard', color: '#ff4545' },
          ] as { key: Difficulty; label: string; color: string }[]).map(d => {
            const active = filters.difficulties.has(d.key)
            return (
              <button
                key={d.key}
                onClick={() => toggle('difficulties', d.key)}
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px]
                           transition-all text-left border"
                style={{
                  background: active ? `${d.color}10` : 'transparent',
                  borderColor: active ? `${d.color}25` : 'rgba(255,255,255,0.05)',
                  color: active ? d.color : 'rgba(255,255,255,0.3)',
                }}
              >
                <div className="w-1 h-1 rounded-full"
                     style={{ background: active ? d.color : 'rgba(255,255,255,0.2)' }} />
                {d.label}
              </button>
            )
          })}
        </div>
      </div>
    </aside>
  )
}

// ── Results page ──────────────────────────────────────────
export default function ResultsPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { userId, getToken } = useAuth()

  const rawMatches  = (useQuery(api.jobs.getMatchResults, { userId: userId ?? '' }) ?? []) as MatchResult[]
  const savedJobIds = (useQuery(api.jobs.getSavedIds,     { userId: userId ?? '' }) ?? []) as string[]
  const appJobIds   = (useQuery(api.applications.getJobIds, { userId: userId ?? '' }) ?? []) as string[]

  const saveJob   = useMutation(api.jobs.saveJob)
  const unsaveJob = useMutation(api.jobs.unsaveJob)

  const [filters, setFilters]           = useState<Filters>(DEFAULT_FILTERS)
  const [applyTarget, setApplyTarget]   = useState<MatchResult | null>(null)
  const [sort, setSort]                 = useState<'score' | 'tier'>('score')
  const [refreshing, setRefreshing]     = useState(false)
  const [localAppliedIds, setLocalAppliedIds] = useState<Set<string>>(new Set())
  const [showFilters, setShowFilters]   = useState(true)

  const appliedIds = useMemo(() => {
    const set = new Set<string>(appJobIds as any)
    localAppliedIds.forEach(id => set.add(id))
    return set
  }, [appJobIds, localAppliedIds])

  // Apply filters + sort
  const filtered = (rawMatches as MatchResult[])
    .filter(m =>
      filters.tiers.has(m.job.company.tier) &&
      filters.locationTypes.has(m.job.locationType) &&
      filters.difficulties.has(m.difficulty) &&
      Math.round(m.matchScore * 100) >= filters.minScore
    )
    .sort((a, b) =>
      sort === 'score'
        ? b.matchScore - a.matchScore
        : a.job.company.tier - b.job.company.tier
    )

  const handleSave = useCallback(async (match: MatchResult) => {
    const isSaved = savedJobIds.includes(match.jobId)
    if (isSaved) {
      await unsaveJob({ userId: userId!, jobId: match.jobId as any })
    } else {
      await saveJob({ userId: userId!, jobId: match.jobId as any })
    }
  }, [savedJobIds, userId, saveJob, unsaveJob])

  const handleApplySuccess = useCallback((match: MatchResult) => {
    setLocalAppliedIds(prev => {
      const next = new Set(prev)
      next.add(match.jobId)
      return next
    })
    setApplyTarget(null)
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const token = await getToken()
      if (token) await runMatching(token)
    } finally {
      setRefreshing(false)
    }
  }

  useGSAP(() => {
    gsap.fromTo('.results-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
  }, { scope: containerRef })

  return (
    <div ref={containerRef}>
      {/* ── Header ──────────────────────────────────── */}
      <div className="results-header flex items-end justify-between mb-8">
        <div>
          <p className="text-xs text-white/30 font-mono uppercase tracking-[0.12em] mb-2">
            Ranked by fit × company tier
          </p>
          <h1 className="font-display text-4xl font-bold">
            Your Matches
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters(p => !p)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs border
                        transition-all ${showFilters
                          ? 'border-white/20 text-white bg-white/[0.06]'
                          : 'border-white/[0.07] text-white/40 hover:border-white/15'
                        }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>

          {/* Sort */}
          <div className="flex items-center bg-white/[0.03] border border-white/[0.07] rounded-xl overflow-hidden">
            {(['score', 'tier'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSort(s)}
                className={`px-4 py-2 text-xs transition-all capitalize ${
                  sort === s ? 'bg-white/[0.07] text-white' : 'text-white/35 hover:text-white/60'
                }`}
              >
                {s === 'score' ? 'Best Match' : 'Company Tier'}
              </button>
            ))}
          </div>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs border
                       border-white/[0.07] text-white/40 hover:text-white/70 transition-all
                       disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Count bar ───────────────────────────────── */}
      <div className="flex items-center gap-2 mb-6 text-sm text-white/30">
        <span className="font-display font-bold text-white text-lg">
          {filtered.length}
        </span>
        <span>
          {filtered.length === 1 ? 'match' : 'matches'}
        </span>
        {rawMatches.length !== filtered.length && (
          <span className="text-white/20">
            · {rawMatches.length} total
          </span>
        )}
      </div>

      {/* ── Body: filters + list ─────────────────────── */}
      <div className="flex gap-8">

        {/* Filter panel */}
        {showFilters && (
          <FilterPanel filters={filters} onChange={setFilters} />
        )}

        {/* Job list */}
        <div className="flex-1 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-20 text-white/20">
              <p className="font-display text-2xl mb-2">No matches found</p>
              <p className="text-sm">Try loosening your filters</p>
            </div>
          ) : (
            filtered.map((match, i) => (
              <JobCard
                key={match.id}
                match={match}
                index={i}
                onApply={setApplyTarget}
                onSave={handleSave}
                applied={appliedIds.has(match.jobId)}
                saved={savedJobIds.includes(match.jobId)}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Apply modal ──────────────────────────────── */}
      {applyTarget && (
        <ApplyModal
          match={applyTarget}
          onClose={() => setApplyTarget(null)}
          onSuccess={() => handleApplySuccess(applyTarget)}
        />
      )}
    </div>
  )
}
