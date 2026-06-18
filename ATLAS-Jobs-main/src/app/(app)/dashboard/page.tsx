'use client'

import { useState, useMemo } from 'react'
import { useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import type { Application } from '@/lib/types'
import {
  Briefcase,
  Clock,
  Target,
  Trophy,
  TrendingUp,
  Zap,
  Calendar,
  Flag,
  Plus,
  ChevronRight
} from 'lucide-react'

export default function DashboardPage() {
  const auth = useAuth()
  const userId = auth.userId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"
  
  // Real Convex query for application status tracking
  const rawApps = (useQuery(api.applications.getAll, { userId: userId ?? '' }) ?? []) as any[]
  
  // Compute dynamic stats based on Convex data
  const totalApps = rawApps.length
  const inProgressApps = rawApps.filter(a => ['applied', 'viewed', 'interview'].includes(a.status)).length
  const interviewApps = rawApps.filter(a => a.status === 'interview').length
  const activeRate = totalApps > 0 ? Math.round((inProgressApps / totalApps) * 100) : 0
  const offerApps = rawApps.filter(a => a.status === 'offered').length
  const interestedApps = rawApps.filter(a => a.status === 'viewed').length
  const appliedApps = rawApps.filter(a => a.status === 'applied').length

  // Goals data matching the screenshot exactly
  const goals = [
    { id: 1, title: 'Send 10 applications', current: appliedApps, target: 10 },
    { id: 2, title: 'Receive 1 offer', current: offerApps, target: 1 },
    { id: 3, title: 'Send 10 applications', current: appliedApps, target: 10 },
    { id: 4, title: 'Receive 1 offer', current: offerApps, target: 1 }
  ]

  const activeGoalsCount = goals.length
  const completedGoalsCount = goals.filter(g => g.current >= g.target).length

  return (
    <div className="space-y-8 text-white">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight font-display">Dashboard</h1>
        </div>
        <button 
          onClick={() => window.location.href = '/tracker'}
          className="flex items-center gap-2 px-4 py-2 border border-white/[0.07] rounded-xl text-white/80 bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/[0.12] transition-colors font-semibold text-xs shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4 text-white/40" />
          Add Application
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Card 1: Total Applications */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] border-t-4 border-t-white/40 rounded-2xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px] backdrop-blur-xl">
          <div>
            <span className="text-white/40 text-xs font-semibold uppercase tracking-wider font-mono">Total Applications</span>
            <h2 className="text-4xl font-bold text-white mt-2 font-display">{totalApps}</h2>
          </div>
          <Briefcase className="w-5 h-5 text-white/20 absolute top-5 right-5" />
        </div>

        {/* Card 2: In Progress */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] border-t-4 border-t-[#5b73ff] rounded-2xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px] backdrop-blur-xl">
          <div>
            <span className="text-white/40 text-xs font-semibold uppercase tracking-wider font-mono">In Progress</span>
            <h2 className="text-4xl font-bold text-white mt-2 font-display">{inProgressApps}</h2>
            <p className="text-white/40 text-[11px] mt-1">Active applications</p>
          </div>
          <Clock className="w-5 h-5 text-[#5b73ff]/40 absolute top-5 right-5" />
        </div>

        {/* Card 3: Active Rate */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] border-t-4 border-t-[#00c781] rounded-2xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px] backdrop-blur-xl">
          <div>
            <span className="text-white/40 text-xs font-semibold uppercase tracking-wider font-mono">Active Rate</span>
            <h2 className="text-4xl font-bold text-white mt-2 font-display">{activeRate}%</h2>
            <p className="text-white/40 text-[11px] mt-1">In progress vs total</p>
          </div>
          <Target className="w-5 h-5 text-[#00c781]/40 absolute top-5 right-5" />
        </div>

        {/* Card 4: Offers */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] border-t-4 border-t-[#a78bfa] rounded-2xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px] backdrop-blur-xl">
          <div>
            <span className="text-white/40 text-xs font-semibold uppercase tracking-wider font-mono">Offers</span>
            <h2 className="text-4xl font-bold text-white mt-2 font-display">{offerApps}</h2>
            <p className="text-white/40 text-[11px] mt-1 font-medium">Keep going!</p>
          </div>
          <Trophy className="w-5 h-5 text-[#a78bfa]/40 absolute top-5 right-5" />
        </div>
      </div>

      {/* Middle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Application Pipeline */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm lg:col-span-2 flex flex-col justify-between backdrop-blur-xl">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="font-bold text-lg text-white font-display">Application Pipeline</h3>
              <p className="text-white/40 text-xs">Status distribution across stages</p>
            </div>
            <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
              <TrendingUp className="w-4 h-4 text-white/40" />
            </div>
          </div>
          
          {/* Chart Area */}
          <div className="h-48 flex items-end justify-between px-4 mb-4 border-b border-white/[0.05] pb-2 relative">
            {/* Y Axis Guide Lines */}
            <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>4</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>3</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>2</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>1</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>0</span></div>
            </div>

            {/* Stages Columns */}
            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-white/80 mb-1">{interestedApps}</span>
              <div 
                className="w-12 bg-white/5 border-t-2 border-t-white/40 rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(interestedApps * 35, 4)}px` }} 
              />
              <span className="text-[11px] text-white/40 mt-2 font-mono">Interested</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-[#5b73ff] mb-1">{appliedApps}</span>
              <div 
                className="w-12 bg-[#5b73ff]/10 border-t-2 border-t-[#5b73ff] rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(appliedApps * 35, 4)}px` }} 
              />
              <span className="text-[11px] text-white/40 mt-2 font-mono">Applied</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-[#a78bfa] mb-1">{interviewApps}</span>
              <div 
                className="w-12 bg-[#a78bfa]/10 border-t-2 border-t-[#a78bfa] rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(interviewApps * 35, 4)}px` }} 
              />
              <span className="text-[11px] text-white/40 mt-2 font-mono">Interviewing</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-[#00c781] mb-1">{offerApps}</span>
              <div 
                className="w-12 bg-[#00c781]/10 border-t-2 border-t-[#00c781] rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(offerApps * 35, 4)}px` }} 
              />
              <span className="text-[11px] text-white/40 mt-2 font-mono">Offer</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-6 justify-start text-xs font-medium pl-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white/40" />
              <span className="text-white/40">Interested</span>
              <span className="text-white font-bold">{interestedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#5b73ff]" />
              <span className="text-white/40">Applied</span>
              <span className="text-white font-bold">{appliedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#a78bfa]" />
              <span className="text-white/40">Interviewing</span>
              <span className="text-white font-bold">{interviewApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00c781]" />
              <span className="text-white/40">Offer</span>
              <span className="text-white font-bold">{offerApps}</span>
            </div>
          </div>
        </div>

        {/* Priority Mix */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm flex flex-col justify-between backdrop-blur-xl">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-white font-display">Priority Mix</h3>
              <p className="text-white/40 text-xs">By importance level</p>
            </div>
            <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
              <Zap className="w-4 h-4 text-white/40" />
            </div>
          </div>

          {/* Dotted Circle State */}
          <div className="h-40 flex items-center justify-center relative">
            <div className="w-28 h-28 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center">
              <span className="text-white/30 text-xs font-semibold">No data yet</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex justify-between items-center text-xs font-medium px-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#ff4545]" />
              <span className="text-white/40">High</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
              <span className="text-white/40">Medium</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00c781]" />
              <span className="text-white/40">Low</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Activity */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm flex flex-col justify-between backdrop-blur-xl">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-lg text-white font-display">Weekly Activity</h3>
              <p className="text-white/40 text-xs">Applications added over the past 7 days</p>
            </div>
            <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
              <Calendar className="w-4 h-4 text-white/40" />
            </div>
          </div>

          <div className="h-40 flex items-end justify-between border-b border-white/[0.05] pb-2 relative">
            {/* Guide Lines */}
            <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>4</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>3</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>2</span></div>
              <div className="border-t border-white/[0.02] w-full flex justify-between text-[10px] text-white/20"><span>1</span></div>
            </div>
            
            {/* Empty stats bars */}
            <div className="w-full h-full flex items-end justify-around z-10">
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
              <div className="w-6 h-1 bg-white/[0.04] rounded-t-sm" />
            </div>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[220px] backdrop-blur-xl">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-white font-display">Upcoming</h3>
              <p className="text-white/40 text-xs">Next steps scheduled</p>
            </div>
            <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
              <Calendar className="w-4 h-4 text-white/40" />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-6">
            <div className="w-12 h-12 rounded-xl bg-[#00c781]/10 border border-[#00c781]/20 flex items-center justify-center mb-3">
              <Calendar className="w-6 h-6 text-[#00c781]" />
            </div>
            <span className="text-white/80 text-sm font-semibold">No upcoming tasks</span>
            <span className="text-white/40 text-xs mt-1">Add tasks in the Calendar</span>
          </div>
        </div>
      </div>

      {/* Goals Section */}
      <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm backdrop-blur-xl">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="font-bold text-lg text-white font-display">Your Goals</h3>
            <p className="text-white/40 text-xs">{activeGoalsCount} active · {completedGoalsCount} completed</p>
          </div>
          <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
            <Flag className="w-4 h-4 text-white/40" />
          </div>
        </div>

        {/* Progress List */}
        <div className="space-y-4">
          {goals.map((g, idx) => {
            const pct = Math.min(Math.round((g.current / g.target) * 100), 100)
            return (
              <div key={idx} className="flex flex-col">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border border-white/[0.08] flex items-center justify-center bg-white/[0.02]">
                      <span className="text-[10px] text-white/30">✓</span>
                    </div>
                    <span className="text-white/80 font-medium text-sm">{g.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-white/40 font-mono">
                    <span>{g.current}/{g.target}</span>
                    <span className="font-bold text-white/70">{pct}%</span>
                  </div>
                </div>
                <div className="w-full bg-white/[0.04] h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-[#5b73ff] h-full transition-all duration-500 rounded-full" 
                    style={{ width: `${pct}%` }} 
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent Applications */}
      <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[260px] backdrop-blur-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-lg text-white font-display">Recent Applications</h3>
            <p className="text-white/40 text-xs">Your latest tracked opportunities</p>
          </div>
          <div className="p-2 bg-white/[0.02] border border-white/[0.05] rounded-xl">
            <Clock className="w-4 h-4 text-white/40" />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-8">
          <button 
            onClick={() => window.location.href = '/tracker'}
            className="w-12 h-12 rounded-full bg-white/[0.02] border border-white/[0.07] flex items-center justify-center mb-3 hover:bg-white/[0.06] hover:border-white/[0.12] hover:scale-105 transition-all shadow-sm cursor-pointer text-white/40"
          >
            <Plus className="w-6 h-6 text-white/40" />
          </button>
          <span className="text-white/80 text-sm font-semibold">No applications yet</span>
          <span className="text-white/40 text-xs mt-1">Click &quot;Add Application&quot; to start tracking</span>
        </div>
      </div>
    </div>
  )
}
