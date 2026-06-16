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
  const { userId } = useAuth()
  
  // Real Convex query for application status tracking
  const rawApps = (useQuery(api.applications.getAll, { userId: userId ?? '' }) ?? []) as Application[]
  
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
    <div className="bg-[#f8fafc] text-slate-800 -mx-6 -my-10 px-8 py-10 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
        </div>
        <button 
          onClick={() => window.location.href = '/tracker'}
          className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-slate-700 bg-white hover:bg-slate-50 transition-colors font-medium text-sm shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4 text-slate-500" />
          Add Application
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        {/* Card 1: Total Applications */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-slate-800 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Total Applications</span>
            <h2 className="text-4xl font-bold text-slate-900 mt-2">{totalApps}</h2>
          </div>
          <Briefcase className="w-5 h-5 text-slate-400 absolute top-5 right-5" />
        </div>

        {/* Card 2: In Progress */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-blue-800 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">In Progress</span>
            <h2 className="text-4xl font-bold text-slate-900 mt-2">{inProgressApps}</h2>
            <p className="text-slate-400 text-xs mt-1">Active applications</p>
          </div>
          <Clock className="w-5 h-5 text-slate-400 absolute top-5 right-5" />
        </div>

        {/* Card 3: Active Rate */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-teal-700 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Active Rate</span>
            <h2 className="text-4xl font-bold text-slate-900 mt-2">{activeRate}%</h2>
            <p className="text-slate-400 text-xs mt-1">In progress vs total</p>
          </div>
          <Target className="w-5 h-5 text-slate-400 absolute top-5 right-5" />
        </div>

        {/* Card 4: Offers */}
        <div className="bg-white border border-slate-200 border-t-4 border-t-purple-800 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Offers</span>
            <h2 className="text-4xl font-bold text-slate-900 mt-2">{offerApps}</h2>
            <p className="text-slate-400 text-xs mt-1 font-medium">Keep going!</p>
          </div>
          <Trophy className="w-5 h-5 text-slate-400 absolute top-5 right-5" />
        </div>
      </div>

      {/* Middle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Application Pipeline */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Application Pipeline</h3>
              <p className="text-slate-400 text-xs">Status distribution across stages</p>
            </div>
            <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
              <TrendingUp className="w-4 h-4 text-slate-400" />
            </div>
          </div>
          
          {/* Chart Area */}
          <div className="h-48 flex items-end justify-between px-4 mb-4 border-b border-slate-100 pb-2 relative">
            {/* Y Axis Guide Lines */}
            <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>4</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>3</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>2</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>1</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>0</span></div>
            </div>

            {/* Stages Columns */}
            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-slate-800 mb-1">{interestedApps}</span>
              <div 
                className="w-12 bg-slate-800/10 border-t-2 border-t-slate-800 rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(interestedApps * 35, 4)}px` }} 
              />
              <span className="text-xs text-slate-400 mt-2">Interested</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-slate-800 mb-1">{appliedApps}</span>
              <div 
                className="w-12 bg-blue-800/10 border-t-2 border-t-blue-800 rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(appliedApps * 35, 4)}px` }} 
              />
              <span className="text-xs text-slate-400 mt-2">Applied</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-slate-800 mb-1">{interviewApps}</span>
              <div 
                className="w-12 bg-teal-600/10 border-t-2 border-t-teal-600 rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(interviewApps * 35, 4)}px` }} 
              />
              <span className="text-xs text-slate-400 mt-2">Interviewing</span>
            </div>

            <div className="flex flex-col items-center flex-1 z-10">
              <span className="text-xs font-bold text-slate-800 mb-1">{offerApps}</span>
              <div 
                className="w-12 bg-purple-800/10 border-t-2 border-t-purple-800 rounded-t-sm transition-all duration-500" 
                style={{ height: `${Math.max(offerApps * 35, 4)}px` }} 
              />
              <span className="text-xs text-slate-400 mt-2">Offer</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-6 justify-start text-xs font-medium pl-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-800" />
              <span className="text-slate-500">Interested</span>
              <span className="text-slate-800 font-bold">{interestedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-800" />
              <span className="text-slate-500">Applied</span>
              <span className="text-slate-800 font-bold">{appliedApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
              <span className="text-slate-500">Interviewing</span>
              <span className="text-slate-800 font-bold">{interviewApps}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-800" />
              <span className="text-slate-500">Offer</span>
              <span className="text-slate-800 font-bold">{offerApps}</span>
            </div>
          </div>
        </div>

        {/* Priority Mix */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Priority Mix</h3>
              <p className="text-slate-400 text-xs">By importance level</p>
            </div>
            <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
              <Zap className="w-4 h-4 text-slate-400" />
            </div>
          </div>

          {/* Dotted Circle State */}
          <div className="h-40 flex items-center justify-center relative">
            <div className="w-28 h-28 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center">
              <span className="text-slate-400 text-xs font-semibold">No data yet</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex justify-between items-center text-xs font-medium px-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-slate-500">High</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#b45309]" />
              <span className="text-slate-500">Medium</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              <span className="text-slate-500">Low</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Weekly Activity */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Weekly Activity</h3>
              <p className="text-slate-400 text-xs">Applications added over the past 7 days</p>
            </div>
            <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
          </div>

          <div className="h-40 flex items-end justify-between border-b border-slate-100 pb-2 relative">
            {/* Guide Lines */}
            <div className="absolute inset-x-0 bottom-2 top-0 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>4</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>3</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>2</span></div>
              <div className="border-t border-slate-50 w-full flex justify-between text-[10px] text-slate-300"><span>1</span></div>
            </div>
            
            {/* Empty stats bars */}
            <div className="w-full h-full flex items-end justify-around z-10">
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
              <div className="w-6 h-1 bg-slate-100 rounded-t-sm" />
            </div>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[220px]">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Upcoming</h3>
              <p className="text-slate-400 text-xs">Next steps scheduled</p>
            </div>
            <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-6">
            <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center mb-3">
              <Calendar className="w-6 h-6 text-teal-600" />
            </div>
            <span className="text-slate-700 text-sm font-semibold">No upcoming tasks</span>
            <span className="text-slate-400 text-xs mt-1">Add tasks in the Calendar</span>
          </div>
        </div>
      </div>

      {/* Goals Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm mb-8">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="font-bold text-lg text-slate-900">Your Goals</h3>
            <p className="text-slate-400 text-xs">{activeGoalsCount} active · {completedGoalsCount} completed</p>
          </div>
          <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
            <Flag className="w-4 h-4 text-slate-400" />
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
                    <div className="w-4 h-4 rounded-full border border-slate-200 flex items-center justify-center bg-slate-50">
                      <span className="text-[10px] text-slate-400">✓</span>
                    </div>
                    <span className="text-slate-700 font-medium text-sm">{g.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                    <span>{g.current}/{g.target}</span>
                    <span className="font-bold text-slate-600">{pct}%</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-[#2c5282] h-full transition-all duration-500 rounded-full" 
                    style={{ width: `${pct}%` }} 
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent Applications */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between min-h-[260px]">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-lg text-slate-900">Recent Applications</h3>
            <p className="text-slate-400 text-xs">Your latest tracked opportunities</p>
          </div>
          <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg">
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-8">
          <button 
            onClick={() => window.location.href = '/tracker'}
            className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mb-3 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-6 h-6 text-slate-500" />
          </button>
          <span className="text-slate-700 text-sm font-semibold">No applications yet</span>
          <span className="text-slate-400 text-xs mt-1">Click &quot;Add Application&quot; to start tracking</span>
        </div>
      </div>
    </div>
  )
}
