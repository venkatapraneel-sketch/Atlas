'use client'

import { useRef, useState } from 'react'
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
import { useQuery, useMutation } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import type { Application, AppStatus } from '@/lib/types'
import { GripVertical, ExternalLink, Calendar } from 'lucide-react'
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
      className="bg-[#161616] border border-white/[0.06] rounded-xl p-4
                 hover:border-white/[0.1] transition-all cursor-default group"
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 text-white/20 hover:text-white/50 transition-colors cursor-grab"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white/80 leading-tight mb-1 truncate">
            {(app as any).job?.title ?? 'Position'}
          </p>
          <p className="text-xs text-white/35 mb-3">
            {(app as any).job?.company?.name ?? 'Company'}
          </p>
          <div className="flex items-center gap-2 text-[10px] text-white/20 font-mono">
            <Calendar className="w-3 h-3" />
            {formatDistanceToNow(new Date(app.appliedAt), { addSuffix: true })}
          </div>
        </div>
        <a
          href={(app as any).job?.applyUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white/20 hover:text-white/60 transition-colors opacity-0
                     group-hover:opacity-100"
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
      className="flex-1 min-w-[200px] flex flex-col"
    >
      {/* Column header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: col.color }} />
          <span className="text-xs font-medium text-white/60">{col.label}</span>
        </div>
        <span
          className="text-[10px] font-mono px-1.5 py-0.5 rounded-md"
          style={{ color: col.color, background: `${col.color}18` }}
        >
          {apps.length}
        </span>
      </div>

      {/* Top accent */}
      <div
        className="h-0.5 rounded-full mb-3"
        style={{ background: `linear-gradient(90deg, ${col.color}, transparent)` }}
      />

      {/* Cards */}
      <div className="flex-1 space-y-2 min-h-[120px] rounded-xl p-2
                      border border-dashed border-white/[0.04]">
        <SortableContext items={apps.map(a => a.id)} strategy={verticalListSortingStrategy}>
          {apps.map(app => (
            <AppCard key={app.id} app={app} />
          ))}
        </SortableContext>
        {apps.length === 0 && (
          <div className="flex items-center justify-center h-20 text-[10px]
                          text-white/15 font-mono">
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

  const rawApps       = useQuery(api.applications.getAll, { userId: userId ?? '' }) as any
  const updateStatus  = useMutation(api.applications.updateStatus)

  const [activeId, setActiveId] = useState<string | null>(null)
  const [apps, setApps]         = useState<Application[]>([])
  const [prevRawApps, setPrevRawApps] = useState<Application[] | undefined>(undefined)

  if (rawApps !== undefined && rawApps !== prevRawApps) {
    setPrevRawApps(rawApps as Application[])
    setApps(rawApps as Application[])
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  useGSAP(() => {
    gsap.fromTo('.tracker-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
    gsap.fromTo('.tracker-col',
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.07, delay: 0.2, ease: 'power3.out' }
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
    const appToUpdate = apps.find(a => a.id === active.id)
    if (appToUpdate) {
      await updateStatus({ id: appToUpdate.id as any, status: targetCol.key })
    }
  }

  const activeApp = apps.find(a => a.id === activeId)

  // Group by status
  const byStatus = (status: AppStatus) =>
    apps.filter(a => a.status === status)

  const total      = apps.length
  const interviewN = apps.filter(a => a.status === 'interview').length
  const rate       = total > 0 ? Math.round((interviewN / total) * 100) : 0

  return (
    <div ref={containerRef}>
      {/* Header */}
      <div className="tracker-header flex items-end justify-between mb-8">
        <div>
          <p className="text-xs text-white/30 font-mono uppercase tracking-[0.12em] mb-2">
            Application Pipeline
          </p>
          <h1 className="font-display text-4xl font-bold">Tracker</h1>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div className="text-right">
            <p className="font-display font-bold text-2xl text-white">{total}</p>
            <p className="text-xs text-white/30">Applications</p>
          </div>
          <div className="text-right">
            <p className="font-display font-bold text-2xl text-[#a78bfa]">{interviewN}</p>
            <p className="text-xs text-white/30">Interviews</p>
          </div>
          <div className="text-right">
            <p className="font-display font-bold text-2xl text-[#00c781]">{rate}%</p>
            <p className="text-xs text-white/30">Interview Rate</p>
          </div>
        </div>
      </div>

      {/* Kanban */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map(col => (
            <div key={col.key} className="tracker-col flex-1 min-w-[200px]">
              <Column col={col} apps={byStatus(col.key)} />
            </div>
          ))}
        </div>

        <DragOverlay>
          {activeApp && <AppCard app={activeApp} />}
        </DragOverlay>
      </DndContext>

      {/* Empty state */}
      {apps.length === 0 && (
        <div className="text-center py-20 text-white/20">
          <p className="font-display text-2xl mb-2">No applications yet</p>
          <p className="text-sm">Apply to jobs from the Matches page and they&apos;ll appear here</p>
        </div>
      )}
    </div>
  )
}
