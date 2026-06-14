'use client'

import type { Tier, LocationType, Difficulty } from '@/lib/types'

export function TierBadge({ tier }: { tier: Tier }) {
  const labels: Record<Tier, string> = {
    1: 'Tier 1 · FAANG',
    2: 'Tier 2 · Unicorn',
    3: 'Tier 3 · Enterprise',
    4: 'Tier 4 · Consulting',
    5: 'Tier 5 · Startup',
  }
  const colors: Record<Tier, string> = {
    1: '#f59e0b', // gold
    2: '#5b73ff', // blue
    3: '#00c781', // green
    4: '#a78bfa', // purple
    5: '#64748b', // slate
  }

  return (
    <span
      className="px-2 py-0.5 rounded-md text-[9px] font-mono font-medium border"
      style={{
        color: colors[tier],
        background: `${colors[tier]}10`,
        borderColor: `${colors[tier]}30`,
      }}
    >
      {labels[tier]}
    </span>
  )
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const config: Record<Difficulty, { label: string; color: string }> = {
    easy: { label: 'Easy ATS', color: '#00c781' },
    medium: { label: 'Medium ATS', color: '#f59e0b' },
    hard: { label: 'Hard ATS', color: '#ff6b35' },
    very_hard: { label: 'Very Hard ATS', color: '#ff4545' },
  }
  const { label, color } = config[difficulty]

  return (
    <span
      className="px-2 py-0.5 rounded-md text-[9px] font-mono border"
      style={{
        color,
        background: `${color}10`,
        borderColor: `${color}25`,
      }}
    >
      {label}
    </span>
  )
}

export function LocationBadge({ type }: { type: LocationType }) {
  const config: Record<LocationType, { label: string; color: string }> = {
    remote: { label: 'Remote', color: '#38bdf8' },
    hybrid: { label: 'Hybrid', color: '#a78bfa' },
    onsite: { label: 'Onsite', color: '#94a3b8' },
    unknown: { label: 'Location N/A', color: '#64748b' },
  }
  const { label, color } = config[type]

  return (
    <span
      className="px-2 py-0.5 rounded-md text-[9px] font-mono border"
      style={{
        color,
        background: `${color}0c`,
        borderColor: `${color}20`,
      }}
    >
      {label}
    </span>
  )
}

export function ATSBadge({ platform }: { platform: string }) {
  // Simple check for platform mapping
  const normalized = platform.toLowerCase()
  let label = platform
  let color = '#a1a1aa' // default gray

  if (normalized.includes('greenhouse')) {
    label = 'Greenhouse'
    color = '#00c781'
  } else if (normalized.includes('lever')) {
    label = 'Lever'
    color = '#5b73ff'
  } else if (normalized.includes('ashby')) {
    label = 'Ashby'
    color = '#f59e0b'
  } else if (normalized.includes('workday')) {
    label = 'Workday'
    color = '#ff6b35'
  }

  return (
    <span
      className="text-[8px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded
                 bg-white/[0.03] border border-white/[0.05]"
      style={{ color: `${color}d0` }}
    >
      {label}
    </span>
  )
}
