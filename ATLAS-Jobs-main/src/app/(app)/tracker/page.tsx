'use client'

import { useRef, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import {
  DndContext, DragEndEvent, DragOverlay, DragStartEvent,
  PointerSensor, useSensor, useSensors, closestCenter,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQuery, useMutation } from '@/lib/convex-supabase-mock'
import { useAuth } from "@/components/auth/custom-auth"
import { api } from '../../../../convex/_generated/api'
import type { Application, AppStatus } from '@/lib/types'
import { GripVertical, ExternalLink, Calendar, Layers, Activity, Star } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

gsap.registerPlugin(Flip)

const COLUMNS: { key: AppStatus; label: string; color: string }[] = [
  { key: 'applied',    label: 'Applied',      color: '#5b73ff' },
  { key: 'viewed',     label: 'Viewed',       color: '#f59e0b' },
  { key: 'interview',  label: 'Interviewing', color: '#a78bfa' },
  { key: 'offered',    label: 'Offered',      color: '#00c781' },
  { key: 'rejected',   label: 'Rejected',     color: '#ff4545' },
]

function AppCard({ app, isDragging }: { app: Application; isDragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: app.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white dark:bg-white/[0.01] hover:bg-slate-50 dark:hover:bg-white/[0.03] border rounded-xl p-4 transition-all duration-200 cursor-default group shadow-sm select-none ${
        isDragging 
          ? 'border-[#5b73ff]/40 shadow-[0_0_15px_rgba(91,115,255,0.15)] bg-slate-50 dark:bg-white/[0.04]'
          : 'border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.12]'
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 text-slate-300 dark:text-white/20 hover:text-slate-500 dark:hover:text-white/50 transition-colors cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight mb-1 truncate group-hover:text-[#5b73ff] transition-colors">
            {(app as any).job?.title ?? 'Position'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-white/45 mb-3 truncate">
            {(app as any).job?.company?.name ?? 'Company'}
          </p>
          <div className="flex items-center gap-1.5 text-[9px] text-slate-400 dark:text-white/30 font-mono">
            <Calendar className="w-3 h-3 text-slate-300 dark:text-white/25" />
            {formatDistanceToNow(new Date(app.appliedAt), { addSuffix: true })}
          </div>
        </div>
        <a
          href={(app as any).job?.applyUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-300 dark:text-white/20 hover:text-slate-600 dark:hover:text-white/60 transition-colors opacity-0 group-hover:opacity-100 flex items-center justify-center p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  )
}

function Column({
  col, apps,
}: {
  col: typeof COLUMNS[0]
  apps: Application[]
}) {
  const { setNodeRef } = useSortable({ id: col.key })

  return (
    <div
      ref={setNodeRef}
      className="flex-1 min-w-[200px] flex flex-col bg-white/80 dark:bg-[#0c0c0e]/40 border border-slate-200 dark:border-white/[0.04] p-4.5 rounded-2xl backdrop-blur-xl hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors"
    >
      {/* Column header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full shadow-[0_0_8px_currentColor]" style={{ background: col.color, color: col.color }} />
          <span className="text-xs font-bold text-slate-700 dark:text-white/70 tracking-tight">{col.label}</span>
        </div>
        <span
          className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border"
          style={{ 
            color: col.color, 
            background: `${col.color}10`,
            borderColor: `${col.color}25`
          }}
        >
          {apps.length}
        </span>
      </div>

      {/* Top accent */}
      <div
        className="h-[2px] rounded-full mb-4.5 shadow-[0_1px_4px_rgba(255,255,255,0.05)]"
        style={{ background: `linear-gradient(90deg, ${col.color}, transparent)` }}
      />

      {/* Cards container */}
      <div className="flex-1 space-y-2.5 min-h-[200px] rounded-xl p-1.5 border border-dashed border-slate-200 dark:border-white/[0.03] transition-colors bg-slate-50/50 dark:bg-white/[0.005]">
        <SortableContext items={apps.map(a => a.id)} strategy={verticalListSortingStrategy}>
          {apps.map(app => (
            <AppCard key={app.id} app={app} />
          ))}
        </SortableContext>
        {apps.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-[10px] text-slate-400 dark:text-white/20 font-mono text-center">
            <span className="text-xs mb-1 opacity-40">📥</span>
            Drop here
          </div>
        )}
      </div>
    </div>
  )
}

export default function TrackerPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const auth = useAuth()
  const userId = auth.userId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"
  const router = useRouter()

  const profile = useQuery(api.profiles.getVerified, userId ? { clerkId: userId } : "skip")
  const draftProfile = useQuery(api.profiles.getDraft, userId ? { clerkId: userId } : "skip")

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

  const rawApps       = useQuery(api.applications.getAll, { userId: userId ?? '' }) as any
  const updateStatus  = useMutation(api.applications.updateStatus)

  const [activeId, setActiveId] = useState<string | null>(null)
  const [apps, setApps]         = useState<Application[]>([])
  const [prevRawApps, setPrevRawApps] = useState<Application[] | undefined>(undefined)

  if (rawApps !== undefined && rawApps !== prevRawApps) {
    setPrevRawApps(rawApps)
    setApps(Array.isArray(rawApps) ? rawApps : [])
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  useGSAP(() => {
    gsap.fromTo('.tracker-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
    gsap.fromTo('.tracker-stat-widget',
      { y: 15, opacity: 0, scale: 0.98 },
      { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(1.2)', delay: 0.15 }
    )
    gsap.fromTo('.tracker-col',
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.07, delay: 0.3, ease: 'power3.out' }
    )
  }, { scope: containerRef })

  const handleDragStart = (e: DragStartEvent) => {
    setActiveId(e.active.id as string)
  }

  const handleDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e
    setActiveId(null)
    if (!over || active.id === over.id) return

    // Determine target column
    const targetCol = COLUMNS.find(c => c.key === over.id)
    if (!targetCol) return

    // Update locally first (optimistic)
    setApps(prev =>
      prev.map(a =>
        a.id === active.id ? { ...a, status: targetCol.key } : a
      )
    )

    // Persist
    const appToUpdate = apps?.find(a => a.id === active.id)
    if (appToUpdate) {
      await updateStatus({ id: appToUpdate.id as any, status: targetCol.key })
    }
  }

  const activeApp = apps?.find(a => a.id === activeId)

  // Group by status
  const byStatus = (status: AppStatus) =>
    (apps || []).filter(a => a.status === status)

  const total      = apps?.length || 0
  const interviewN = (apps || []).filter(a => a.status === 'interview').length
  const rate       = total > 0 ? Math.round((interviewN / total) * 100) : 0

  return (
    <div ref={containerRef} className="space-y-8 relative">
      {/* Background ambient light effects */}
      <div className="absolute top-0 right-10 w-96 h-96 bg-[#5b73ff]/5 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />
      <div className="absolute bottom-20 left-10 w-80 h-80 bg-[#a78bfa]/3 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Header */}
      <div className="tracker-header flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-white/[0.06]">
        <div>
          <p className="text-xs text-slate-500 dark:text-white/30 font-mono uppercase tracking-[0.12em] mb-2 font-semibold">
            Application Pipeline
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-white/70 bg-clip-text text-transparent">
            Tracker
          </h1>
        </div>

        {/* Dynamic counters as premium glass cards */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="tracker-stat-widget bg-white/80 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/10 transition-colors p-4.5 rounded-2xl min-w-[130px] flex items-center gap-3 backdrop-blur-xl shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-[#5b73ff]/10 flex items-center justify-center border border-[#5b73ff]/20 text-[#5b73ff]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="font-mono text-xl font-black text-slate-900 dark:text-white leading-none">{total}</p>
              <p className="text-[10px] text-slate-500 dark:text-white/30 font-medium tracking-wide mt-1.5">Applications</p>
            </div>
          </div>

          <div className="tracker-stat-widget bg-white/80 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/10 transition-colors p-4.5 rounded-2xl min-w-[130px] flex items-center gap-3 backdrop-blur-xl shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-[#a78bfa]/10 flex items-center justify-center border border-[#a78bfa]/20 text-[#a78bfa]">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <p className="font-mono text-xl font-black text-[#a78bfa] leading-none">{interviewN}</p>
              <p className="text-[10px] text-slate-500 dark:text-white/30 font-medium tracking-wide mt-1.5">Interviews</p>
            </div>
          </div>

          <div className="tracker-stat-widget bg-white/80 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/10 transition-colors p-4.5 rounded-2xl min-w-[130px] flex items-center gap-3 backdrop-blur-xl shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-[#00c781]/10 flex items-center justify-center border border-[#00c781]/20 text-[#00c781]">
              <Star className="w-4 h-4" />
            </div>
            <div>
              <p className="font-mono text-xl font-black text-[#00c781] leading-none">{rate}%</p>
              <p className="text-[10px] text-slate-500 dark:text-white/30 font-medium tracking-wide mt-1.5">Success Rate</p>
            </div>
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-5 overflow-x-auto pb-6 pt-2 select-none">
          {COLUMNS.map(col => (
            <div key={col.key} className="tracker-col flex-1 min-w-[220px]">
              <Column col={col} apps={byStatus(col.key)} />
            </div>
          ))}
        </div>

        <DragOverlay>
          {activeApp && <AppCard app={activeApp} isDragging={false} />}
        </DragOverlay>
      </DndContext>

      {/* Empty state */}
      {(apps || []).length === 0 && (
        <div className="text-center py-24 border border-dashed border-slate-200 dark:border-white/[0.05] rounded-3xl bg-slate-50/50 dark:bg-white/[0.005] backdrop-blur-md">
          <p className="font-display text-xl font-bold text-slate-400 dark:text-white/40 mb-2">No applications tracked yet</p>
          <p className="text-xs text-slate-400 dark:text-white/20 font-mono">
            Apply to jobs from the board and ATLAS will help you structure your pipeline.
          </p>
        </div>
      )}
    </div>
  )
}
