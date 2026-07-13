'use client'

import { useState, useMemo, useRef } from 'react'
import { useQuery } from '@/lib/convex-supabase-mock'
import { useAuth } from "@/components/auth/custom-auth"
import { api } from '../../../../convex/_generated/api'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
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
  ChevronRight,
  Sparkles
} from 'lucide-react'

export default function DashboardPage() {
  const auth = useAuth()
  const userId = auth.userId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"
  const containerRef = useRef<HTMLDivElement>(null)
  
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
    { id: 3, title: 'Interview at 3 companies', current: interviewApps, target: 3 },
    { id: 4, title: 'Save 15 interesting roles', current: interestedApps, target: 15 }
  ]

  const activeGoalsCount = goals.length
  const completedGoalsCount = goals.filter(g => g.current >= g.target).length

  // Entrance animations via GSAP
  useGSAP(() => {
    // 1. Stagger header and button
    gsap.fromTo('.dashboard-header-item',
      { y: -15, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.08, ease: 'power3.out' }
    )
    // 2. Stagger metric cards
    gsap.fromTo('.metric-card',
      { y: 25, opacity: 0, scale: 0.97 },
      { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.06, ease: 'back.out(1.2)', delay: 0.1 }
    )
    // 3. Stagger blocks
    gsap.fromTo('.dashboard-block',
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out', delay: 0.2 }
    )
  }, { scope: containerRef })

  return (
    <div ref={containerRef} className="space-y-8 text-slate-800 dark:text-white relative">
      {/* Background radial glows for premium layout context */}
      <div className="absolute top-0 right-10 w-96 h-96 bg-[#5b73ff]/5 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />
      <div className="absolute bottom-20 left-10 w-80 h-80 bg-[#00c781]/3 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="dashboard-header-item">
          <h1 className="text-3xl font-extrabold tracking-tight font-display bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-white/60 bg-clip-text text-transparent">
            Workspace
          </h1>
          <p className="text-slate-500 dark:text-white/40 text-xs mt-1 font-mono font-semibold tracking-wider">
            ATLAS CAREER DASHBOARD
          </p>
        </div>
        <button 
          onClick={() => window.location.href = '/tracker'}
          className="dashboard-header-item flex items-center gap-2 px-4.5 py-2.5 rounded-xl text-white font-bold bg-[#5b73ff] hover:bg-[#485eff] active:scale-[0.98] transition-all duration-200 font-sans text-xs shadow-[0_4px_20px_rgba(91,115,255,0.3)] hover:shadow-[0_4px_25px_rgba(91,115,255,0.45)] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Application
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1: Total Applications */}
        <div className="metric-card group relative overflow-hidden bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.12] hover:bg-slate-50 dark:hover:bg-[#121212]/80 transition-all duration-300 rounded-2xl p-5 shadow-sm dark:shadow-none flex flex-col justify-between min-h-[125px] backdrop-blur-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-gradient-to-br from-white/5 to-transparent blur-xl rounded-full opacity-50 group-hover:scale-125 transition-transform duration-500" />
          <div>
            <span className="text-slate-500 dark:text-white/45 text-[10px] font-bold uppercase tracking-widest font-mono">Total Applications</span>
            <h2 className="text-4xl font-extrabold text-slate-900 dark:text-white mt-2 font-display">{totalApps}</h2>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.03]">
            <span className="text-[11px] text-slate-500 dark:text-white/30 font-medium">All recorded roles</span>
            <Briefcase className="w-4 h-4 text-slate-400 dark:text-white/30" />
          </div>
        </div>

        {/* Card 2: In Progress */}
        <div className="metric-card group relative overflow-hidden bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-[#5b73ff]/45 hover:bg-slate-50 dark:hover:bg-[#121212]/80 transition-all duration-300 rounded-2xl p-5 shadow-sm dark:shadow-none flex flex-col justify-between min-h-[125px] backdrop-blur-xl hover:shadow-[0_8px_35px_rgba(91,115,255,0.08)]">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-gradient-to-br from-[#5b73ff]/10 to-transparent blur-xl rounded-full opacity-50 group-hover:scale-125 transition-transform duration-500" />
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#5b73ff] to-[#5b73ff]/20" />
          <div>
            <span className="text-slate-500 dark:text-white/45 text-[10px] font-bold uppercase tracking-widest font-mono">In Progress</span>
            <h2 className="text-4xl font-extrabold text-slate-900 dark:text-white mt-2 font-display">{inProgressApps}</h2>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.03]">
            <span className="text-[11px] text-[#5b73ff]/80 font-semibold font-mono">Active tracking pipeline</span>
            <Clock className="w-4 h-4 text-[#5b73ff]" />
          </div>
        </div>

        {/* Card 3: Active Rate */}
        <div className="metric-card group relative overflow-hidden bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-[#00c781]/45 hover:bg-slate-50 dark:hover:bg-[#121212]/80 transition-all duration-300 rounded-2xl p-5 shadow-sm dark:shadow-none flex flex-col justify-between min-h-[125px] backdrop-blur-xl hover:shadow-[0_8px_35px_rgba(0,199,129,0.08)]">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-gradient-to-br from-[#00c781]/10 to-transparent blur-xl rounded-full opacity-50 group-hover:scale-125 transition-transform duration-500" />
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#00c781] to-[#00c781]/20" />
          <div>
            <span className="text-slate-500 dark:text-white/45 text-[10px] font-bold uppercase tracking-widest font-mono">Active Rate</span>
            <h2 className="text-4xl font-extrabold text-slate-900 dark:text-white mt-2 font-display">{activeRate}%</h2>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.03]">
            <span className="text-[11px] text-[#00c781]/80 font-semibold font-mono">Conversion momentum</span>
            <Target className="w-4 h-4 text-[#00c781]" />
          </div>
        </div>

        {/* Card 4: Offers */}
        <div className="metric-card group relative overflow-hidden bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-[#a78bfa]/45 hover:bg-slate-50 dark:hover:bg-[#121212]/80 transition-all duration-300 rounded-2xl p-5 shadow-sm dark:shadow-none flex flex-col justify-between min-h-[125px] backdrop-blur-xl hover:shadow-[0_8px_35px_rgba(167,139,250,0.08)]">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-gradient-to-br from-[#a78bfa]/10 to-transparent blur-xl rounded-full opacity-50 group-hover:scale-125 transition-transform duration-500" />
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#a78bfa] to-[#a78bfa]/20" />
          <div>
            <span className="text-slate-500 dark:text-white/45 text-[10px] font-bold uppercase tracking-widest font-mono">Offers</span>
            <h2 className="text-4xl font-extrabold text-slate-900 dark:text-white mt-2 font-display">{offerApps}</h2>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.03]">
            <span className="text-[11px] text-[#a78bfa]/80 font-semibold font-mono">Goal targets</span>
            <Trophy className="w-4 h-4 text-[#a78bfa]" />
          </div>
        </div>
      </div>

      {/* Middle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Application Pipeline */}
        <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-none lg:col-span-2 flex flex-col justify-between backdrop-blur-xl">
          <div>
            <div className="flex items-start justify-between mb-6">
              <div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Application Pipeline</h3>
                <p className="text-slate-500 dark:text-white/40 text-xs">Status distribution across active stages</p>
              </div>
              <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            
            {/* Chart Area */}
            <div className="h-48 flex items-end justify-between px-4 mb-6 border-b border-slate-200/80 dark:border-white/[0.05] pb-2 relative">
              {/* Y Axis Guide Lines */}
              <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
                <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.02] w-full" />
                <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.02] w-full" />
                <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.02] w-full" />
                <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.02] w-full" />
                <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.02] w-full" />
              </div>

              {/* Stages Columns */}
              <div className="flex flex-col items-center flex-1 z-10 group/col cursor-pointer">
                <span className="text-xs font-bold text-slate-800 dark:text-white/80 mb-1.5 opacity-0 group-hover/col:opacity-100 transition-opacity duration-200">{interestedApps}</span>
                <div 
                  className="w-12 bg-slate-100 dark:bg-white/5 border-t-2 border-t-slate-400 dark:border-t-white/40 rounded-t-lg transition-all duration-500 ease-out hover:bg-slate-200 dark:hover:bg-white/10" 
                  style={{ height: `${Math.max(interestedApps * 35, 6)}px` }} 
                />
                 <span className="text-[11px] text-slate-500 dark:text-white/40 mt-3 font-semibold font-mono">Interested</span>
              </div>
 
              <div className="flex flex-col items-center flex-1 z-10 group/col cursor-pointer">
                <span className="text-xs font-bold text-[#5b73ff] mb-1.5 opacity-0 group-hover/col:opacity-100 transition-opacity duration-200">{appliedApps}</span>
                <div 
                  className="w-12 bg-[#5b73ff]/10 border-t-2 border-t-[#5b73ff] rounded-t-lg transition-all duration-500 ease-out hover:bg-[#5b73ff]/20" 
                  style={{ height: `${Math.max(appliedApps * 35, 6)}px` }} 
                />
                <span className="text-[11px] text-slate-500 dark:text-white/40 mt-3 font-semibold font-mono">Applied</span>
              </div>
 
              <div className="flex flex-col items-center flex-1 z-10 group/col cursor-pointer">
                <span className="text-xs font-bold text-[#a78bfa] mb-1.5 opacity-0 group-hover/col:opacity-100 transition-opacity duration-200">{interviewApps}</span>
                <div 
                  className="w-12 bg-[#a78bfa]/10 border-t-2 border-t-[#a78bfa] rounded-t-lg transition-all duration-500 ease-out hover:bg-[#a78bfa]/20" 
                  style={{ height: `${Math.max(interviewApps * 35, 6)}px` }} 
                />
                <span className="text-[11px] text-slate-500 dark:text-white/40 mt-3 font-semibold font-mono">Interview</span>
              </div>
 
              <div className="flex flex-col items-center flex-1 z-10 group/col cursor-pointer">
                <span className="text-xs font-bold text-[#00c781] mb-1.5 opacity-0 group-hover/col:opacity-100 transition-opacity duration-200">{offerApps}</span>
                <div 
                  className="w-12 bg-[#00c781]/10 border-t-2 border-t-[#00c781] rounded-t-lg transition-all duration-500 ease-out hover:bg-[#00c781]/20" 
                  style={{ height: `${Math.max(offerApps * 35, 6)}px` }} 
                />
                <span className="text-[11px] text-slate-500 dark:text-white/40 mt-3 font-semibold font-mono">Offer</span>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 justify-start text-[11px] font-bold pl-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-white/40" />
              <span className="text-slate-500 dark:text-white/45">Interested</span>
              <span className="text-slate-900 dark:text-white">{interestedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#5b73ff]" />
              <span className="text-[#5b73ff]">Applied</span>
              <span className="text-slate-900 dark:text-white">{appliedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#a78bfa]" />
              <span className="text-[#a78bfa]">Interviewing</span>
              <span className="text-slate-900 dark:text-white">{interviewApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00c781]" />
              <span className="text-[#00c781]">Offer</span>
              <span className="text-slate-900 dark:text-white">{offerApps}</span>
            </div>
          </div>
        </div>

        {/* Priority Mix */}
        <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-none flex flex-col justify-between backdrop-blur-xl">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Priority Mix</h3>
              <p className="text-slate-500 dark:text-white/40 text-xs">Importance distributions</p>
            </div>
            <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
              <Zap className="w-4 h-4" />
            </div>
          </div>

          {/* Dotted Circle State */}
          <div className="h-40 flex items-center justify-center relative">
            <div className="w-28 h-28 rounded-full border border-dashed border-slate-200 dark:border-white/10 flex flex-col items-center justify-center bg-slate-50 dark:bg-white/[0.01]">
              <span className="text-[10px] text-slate-400 dark:text-white/20 font-mono font-bold tracking-wider">NO DATA YET</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex justify-between items-center text-[10px] font-bold font-mono px-4">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
              <span className="text-slate-500 dark:text-white/35">HIGH</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
              <span className="text-slate-500 dark:text-white/35">MEDIUM</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00c781]" />
              <span className="text-slate-500 dark:text-white/35">LOW</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Activity */}
        <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-none flex flex-col justify-between backdrop-blur-xl">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Weekly Activity</h3>
              <p className="text-slate-500 dark:text-white/40 text-xs">Applications added over past 7 days</p>
            </div>
            <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          <div className="h-40 flex items-end justify-between border-b border-slate-200/80 dark:border-white/[0.05] pb-2 relative">
            <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.01] w-full" />
              <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.01] w-full" />
              <div className="border-t border-slate-200/10 dark:border-t dark:border-white/[0.01] w-full" />
            </div>
            
            {/* Empty stats bars */}
            <div className="w-full h-full flex items-end justify-around z-10">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <div key={day} className="flex flex-col items-center gap-2">
                  <div className="w-8 h-1 bg-slate-100 dark:bg-white/[0.03] rounded-t-sm" />
                  <span className="text-[9px] text-slate-400 dark:text-white/20 font-bold font-mono">{day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-sm flex flex-col justify-between min-h-[220px] backdrop-blur-xl">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Upcoming Tasks</h3>
              <p className="text-slate-500 dark:text-white/40 text-xs">Next steps and alerts</p>
            </div>
            <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-6">
            <div className="w-11 h-11 rounded-xl bg-[#00c781]/5 dark:bg-[#00c781]/10 border border-[#00c781]/20 dark:border-[#00c781]/25 flex items-center justify-center mb-3">
              <Calendar className="w-5 h-5 text-[#00c781]" />
            </div>
            <span className="text-slate-800 dark:text-white/80 text-xs font-bold font-display">No tasks scheduled</span>
            <span className="text-slate-500 dark:text-white/35 text-[10px] mt-1 font-mono">Use application boards to add reminders</span>
          </div>
        </div>
      </div>

      {/* Goals Section */}
      <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-none backdrop-blur-xl">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Your Milestones</h3>
            <p className="text-slate-500 dark:text-white/40 text-xs">{activeGoalsCount} goals active · {completedGoalsCount} completed</p>
          </div>
          <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
            <Flag className="w-4 h-4" />
          </div>
        </div>

        {/* Progress List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          {goals.map((g, idx) => {
            const pct = Math.min(Math.round((g.current / g.target) * 100), 100)
            return (
              <div key={idx} className="flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center bg-slate-50 dark:bg-white/[0.02] ${
                      pct === 100 ? 'border-[#00c781]/40 text-[#00c781]' : 'border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-white/30'
                    }`}>
                      <span className="text-[10px] font-extrabold font-mono">✓</span>
                    </div>
                    <span className="text-slate-800 dark:text-white/85 font-bold text-xs">{g.title}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-white/45 font-mono">
                    <span>{g.current}/{g.target}</span>
                    <span className={`font-extrabold ${pct === 100 ? 'text-[#00c781]' : 'text-slate-700 dark:text-white/70'}`}>{pct}%</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.03] h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-700 rounded-full ${
                      pct === 100 ? 'bg-gradient-to-r from-[#00c781] to-[#00f79a]' : 'bg-gradient-to-r from-[#5b73ff] to-[#5b73ff]/80'
                    }`} 
                    style={{ width: `${pct}%` }} 
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent Applications */}
      <div className="dashboard-block bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/[0.08] transition-colors duration-300 rounded-2xl p-6 shadow-sm dark:shadow-sm flex flex-col justify-between min-h-[220px] backdrop-blur-xl relative overflow-hidden">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white font-display">Recent Activity</h3>
            <p className="text-slate-500 dark:text-white/40 text-xs">Latest updates in your job search</p>
          </div>
          <div className="p-2.5 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] rounded-xl text-slate-500 dark:text-white/50">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-8 z-10">
          <button 
            onClick={() => window.location.href = '/tracker'}
            className="w-11 h-11 rounded-full bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.07] flex items-center justify-center mb-3 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:border-slate-300 dark:hover:border-white/[0.12] hover:scale-105 transition-all shadow-sm cursor-pointer text-slate-400 dark:text-white/40"
          >
            <Plus className="w-5 h-5" />
          </button>
          <span className="text-slate-700 dark:text-white/70 text-xs font-bold">No applications recorded yet</span>
          <span className="text-slate-500 dark:text-white/35 text-[10px] mt-1 font-mono">Use the active matching board to start tracking jobs</span>
        </div>
      </div>
    </div>
  )
}
