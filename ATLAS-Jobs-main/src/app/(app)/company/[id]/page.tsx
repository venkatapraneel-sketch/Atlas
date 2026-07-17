'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from "@/components/auth/custom-auth"
import { useQuery, api } from '@/lib/supabase-client'
import { fetchWithAuth } from '@/lib/api/client'
import { 
  Building2, MapPin, Globe, Users, Clock, Sparkles, CheckCircle2, 
  ArrowLeft, Brain, Cpu, Briefcase, GraduationCap, Code2, 
  ShieldAlert, RefreshCw, Loader2, PlayCircle, HelpCircle, Gauge,
  DollarSign, ShieldCheck, Heart, LineChart, Milestone, Info, Sparkle,
  TrendingUp, Award, Calendar, ChevronRight, Ban
} from 'lucide-react'
import Link from 'next/link'

export default function CompanyWorkspacePage() {
  const params = useParams()
  const router = useRouter()
  const { userId, getToken } = useAuth()
  const companyId = params.id as any

  const [isRefreshing, setIsRefreshing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [activeTab, setActiveTab] = useState<'fit' | 'stack' | 'hiring' | 'interviews' | 'comp' | 'history'>('fit')
  const [expandedJobs, setExpandedJobs] = useState<Record<string, boolean>>({})

  // Query details from Convex
  const details = useQuery(api.company_intelligence.getCompanyDetails, {
    companyId: companyId,
    clerkId: userId || undefined
  })

  // Trigger manual enrichment via the FastAPI endpoint
  const handleManualEnrich = async () => {
    setIsRefreshing(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const token = await getToken()
      const res = await fetchWithAuth(`/companies/${companyId}/enrich`, token, {
        method: 'POST'
      })
      if (res.status === 'success') {
        setSuccessMsg('Company intelligence refreshed successfully!')
      } else {
        setErrorMsg('Enrichment failed. Please try again.')
      }
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err.message || 'An error occurred during enrichment.')
    } finally {
      setIsRefreshing(false)
    }
  }

  if (details === undefined) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
        <span className="ml-3 text-sm text-slate-500 dark:text-slate-200 dark:text-white/50 font-mono">Assembling corporate intelligence records...</span>
      </div>
    )
  }

  if (details === null) {
    return (
      <div className="max-w-md mx-auto text-center py-16 bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-8 space-y-6">
        <ShieldAlert className="w-12 h-12 text-[#5b73ff] mx-auto opacity-55" />
        <h2 className="text-xl font-bold">Workspace Not Found</h2>
        <p className="text-slate-500 dark:text-white/40 text-sm">The requested company ID could not be matched with our canonical intelligence layers.</p>
        <button
          onClick={() => router.push('/companies')}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-colors"
        >
          Back to Directory
        </button>
      </div>
    )
  }

  const { company, intelligence, openJobs, candidateInsights, applicationHistory } = details
  const companyExt = company as any
  const companyName = intelligence?.canonicalName || company.name

  // Metrics list for header
  const metrics = intelligence ? [
    { name: 'Hiring Score', data: intelligence.analytics.hiringScore, color: 'text-[#5b73ff] bg-[#5b73ff]/10' },
    { name: 'Engineering Hiring', data: intelligence.analytics.engineeringHiringScore, color: 'text-[#00c781] bg-[#00c781]/10' },
    { name: 'AI/ML Focus', data: intelligence.analytics.aiHiringScore, color: 'text-purple-500 bg-purple-500/10' },
    { name: 'Internship Index', data: intelligence.analytics.internshipFriendliness, color: 'text-amber-500 bg-amber-500/10' },
    { name: 'New Grad Rating', data: intelligence.analytics.newGradFriendliness, color: 'text-indigo-400 bg-[#5b73ff]/10' },
    { name: 'Career Growth', data: intelligence.analytics.careerGrowthScore, color: 'text-rose-500 bg-rose-500/10' },
    { name: 'Difficulty Index', data: intelligence.analytics.applicationCompetitiveness, color: 'text-teal-400 bg-teal-400/10' },
  ] : []

  // Dynamic ATLAS Intelligence fit values (Layer 11)
  const skillMatch = candidateInsights?.skillMatchPercentage || 0
  const cultureMatch = intelligence?.analytics?.careerGrowthScore?.score ? Math.round(intelligence.analytics.careerGrowthScore.score * 1.1) : 0
  const careerGrowth = intelligence?.analytics?.careerGrowthScore?.score ?? 0
  const learningPotential = intelligence?.analytics?.engineeringHiringScore?.score ?? 0
  const companyFit = Math.round((skillMatch + cultureMatch + careerGrowth + learningPotential) / 4)
  const estDiffScore = intelligence?.estimatedInterviewDifficulty === "hard" ? "8/10" : intelligence?.estimatedInterviewDifficulty === "medium" ? "6/10" : "4/10"
  const competitionLevel = intelligence?.estimatedInterviewDifficulty === "hard" ? "High" : "Medium"

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 select-text">
      
      {/* Back Button */}
      <Link 
        href="/companies"
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-200 dark:text-white/50 hover:text-white transition-colors font-mono uppercase tracking-wider"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Company Directory
      </Link>

      {/* Header Profile Card (Layer 1) */}
      <div className="relative bg-gradient-to-br from-slate-50 to-slate-100 dark:from-[#0f0f0f] dark:to-[#0a0a0a] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden shadow-sm dark:shadow-none">
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-[radial-gradient(circle_at_center,rgba(91,115,255,0.06),transparent_70%)] pointer-events-none -z-10" />
        
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {/* Logo container */}
          <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center font-display font-black text-3xl text-slate-700 dark:text-white/70 overflow-hidden relative">
            {company.logoUrl || intelligence?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={company.logoUrl || intelligence?.logo || ''} 
                alt={`${companyName} Logo`}
                className="w-full h-full object-contain p-2"
              />
            ) : (
              companyName.substring(0, 2).toUpperCase()
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">{companyName}</h1>
              {intelligence?.publicPrivateStatus && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/20">
                  {intelligence.publicPrivateStatus} {intelligence.stockTicker ? `(${intelligence.stockTicker})` : ''}
                </span>
              )}
              {company.atsPlatform && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/20">
                  ATS: {company.atsPlatform}
                </span>
              )}
              {intelligence?.parentCompany && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-slate-500 dark:text-white/40 bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
                  Parent: {intelligence.parentCompany}
                </span>
              )}
            </div>
            
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-mono text-slate-500 dark:text-white/40">
              {intelligence?.headquarters && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-white/20" /> {intelligence.headquarters}
                </span>
              )}
              {intelligence?.foundedYear && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-white/20" /> Founded {intelligence.foundedYear}
                </span>
              )}
              {intelligence?.companySize && (
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400 dark:text-white/20" /> Size: {intelligence.companySize}
                </span>
              )}
              {(company.website || intelligence?.officialWebsite) && (
                <a 
                  href={company.website || intelligence?.officialWebsite || ''} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-1 text-[#5b73ff] hover:underline"
                >
                  <Globe className="w-3.5 h-3.5 text-[#5b73ff]/50" /> Portal
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Enrichment trigger & cache status (Layer 16) */}
        <div className="flex flex-col items-end gap-2 w-full md:w-auto">
          <button
            onClick={handleManualEnrich}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-sm text-slate-700 dark:text-white/70 hover:text-white hover:border-white/20 hover:bg-slate-100 dark:bg-white/[0.02] disabled:opacity-55 disabled:cursor-not-allowed transition-all font-semibold w-full md:w-auto justify-center"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Syncing...' : 'Sync Intelligence'}
          </button>
          {successMsg && <span className="text-[10px] text-[#00c781] font-mono">{successMsg}</span>}
          {errorMsg && <span className="text-[10px] text-rose-500 font-mono">{errorMsg}</span>}
          {intelligence?.updatedAt && (
            <span className="text-[9px] text-slate-400 dark:text-white/30 font-mono flex items-center gap-1">
              <Info className="w-2.5 h-2.5" /> Checked: {new Date(intelligence.updatedAt).toLocaleDateString()} (Auto-Cached)
            </span>
          )}
        </div>
      </div>

      {/* Structured Explainable Analytics Gauges */}
      {intelligence?.analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {(metrics as any[]).map((m: any) => (
            <div 
              key={m.name} 
              className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-4 flex flex-col justify-between hover:border-slate-200 dark:border-white/10 transition-all group relative cursor-help"
            >
              {/* Tooltip trigger explanation */}
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 dark:text-white/20" />
              </div>

              <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">{m.name}</span>
              <div className="my-3 flex items-baseline gap-1.5">
                <span className="text-3xl font-display font-extrabold text-white">{m.data.score.toFixed(0)}</span>
                <span className="text-xs font-mono text-slate-500 dark:text-white/40">%</span>
              </div>
              <span className="text-[9px] font-mono text-slate-400 dark:text-white/35 block leading-tight">
                Confidence: <strong className="text-slate-600 dark:text-white/60">{(m.data.confidence * 100).toFixed(0)}%</strong>
              </span>

              {/* Hover explainability details panel */}
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 bg-white dark:bg-black/95 border border-slate-200 dark:border-white/10 p-3 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none z-30 transition-all duration-200">
                <h4 className="text-[10px] font-mono uppercase text-[#5b73ff] mb-1 font-bold">Explainable Intelligence</h4>
                <p className="text-[11px] text-slate-700 dark:text-white/70 leading-relaxed font-light">{m.data.reasoning}</p>
                <div className="mt-2 text-[9px] font-mono text-slate-500 dark:text-white/40 flex justify-between">
                  <span>Method: Deterministic + AI</span>
                  <span>Confidence: {m.data.confidence.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs navigation */}
      <div className="flex border-b border-slate-200/80 dark:border-white/[0.06] overflow-x-auto gap-2 scrollbar-none">
        {[
          { id: 'fit', label: 'Workspace & Fit', icon: Sparkles },
          { id: 'stack', label: 'Engineering & Stack', icon: Code2 },
          { id: 'hiring', label: 'Hiring & Market', icon: LineChart },
          { id: 'interviews', label: 'Interviews & ATS', icon: Brain },
          { id: 'comp', label: 'Comp & Health', icon: DollarSign },
          { id: 'history', label: `Application History (${applicationHistory?.length || 0})`, icon: Briefcase },
        ].map((tab: any) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold font-mono uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-[#5b73ff] text-[#5b73ff] bg-[#5b73ff]/5'
                  : 'border-transparent text-slate-500 dark:text-white/40 hover:text-slate-600 dark:text-white/60 hover:border-slate-200 dark:border-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Active Tab Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side Content Area (corresponds to active tab) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* TAB 1: WORKSPACE & FIT */}
          {activeTab === 'fit' && (
            <div className="space-y-8">
              
              {/* Layer 10: AI Summary */}
              {intelligence?.whyWorkHere && intelligence.whyWorkHere.length > 0 && (
                <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-4">
                  <h3 className="text-xs font-mono uppercase text-[#00c781] tracking-wider flex items-center gap-1.5">
                    <Sparkle className="w-4 h-4 text-[#00c781]" /> Why Work Here (Grounded Summary)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(intelligence.whyWorkHere as string[]).map((point: string, idx: number) => (
                      <div key={idx} className="flex gap-2.5 items-start bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/[0.03] p-3.5 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-[#00c781] flex-shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-700 dark:text-white/70 font-light leading-relaxed">{point}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Layer 15 & Layer 7: Career Fit & Candidate Insights */}
              {candidateInsights ? (
                <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                    <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4" /> Career Fit & Candidate Insights
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 dark:text-white/40 font-mono">Skill Match:</span>
                      <span className="px-2.5 py-1 rounded-xl text-xs font-mono font-bold text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/25">
                        {skillMatch}%
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Strengths & Weaknesses (Layer 7) */}
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 uppercase block">Matched Skills (Strengths)</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(candidateInsights.strengths as string[]).map((s: string, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded-lg bg-[#00c781]/5 border border-[#00c781]/15 text-xs text-[#00c781] font-mono">
                              ✓ {s}
                            </span>
                          ))}
                          {candidateInsights.strengths.length === 0 && (
                            <span className="text-xs text-slate-400 dark:text-white/30 font-light">No direct matching skills mapped.</span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 uppercase block">Missing Skills (Gaps)</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(candidateInsights.weaknesses as string[]).map((s: string, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded-lg bg-rose-500/5 border border-rose-500/15 text-xs text-rose-400 font-mono">
                              ✗ {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Explanations (Layer 15) */}
                    <div className="space-y-4 bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 uppercase block">Why {companyName} Alignment?</span>
                      <div className="space-y-2.5">
                        {(candidateInsights.whyWorkHereExplanation as string[]).map((line: string, idx: number) => (
                          <div key={idx} className="text-xs text-slate-700 dark:text-white/70 font-light flex items-center gap-2">
                            <span className="text-[#00c781] font-bold">{line.startsWith('✓') ? '✓' : '✓'}</span>
                            <span>{line.replace('✓', '').trim()}</span>
                          </div>
                        ))}
                        {(candidateInsights.missingBulletPoints as string[]).map((line: string, idx: number) => (
                          <div key={idx} className="text-xs text-slate-500 dark:text-white/40 font-light flex items-center gap-2">
                            <span className="text-rose-500 font-bold">✗</span>
                            <span className="line-through">{line.replace('✗', '').trim()}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>

                  {/* Career suggestions (Layer 7) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200/80 dark:border-white/[0.05]">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-white/35 uppercase block">Recommended Prep Projects</span>
                      <ul className="space-y-2">
                        {(candidateInsights.recommendedProjects as string[]).map((p: string, idx: number) => (
                          <li key={idx} className="text-xs text-slate-700 dark:text-white/75 font-light leading-relaxed bg-slate-50 dark:bg-black/40 border border-slate-200/50 dark:border-white/[0.03] p-2.5 rounded-lg">
                            💡 {p}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-white/35 uppercase block">Certification Suggestions</span>
                      <ul className="space-y-2">
                        {(candidateInsights.certificationSuggestions as string[]).map((c: string, idx: number) => (
                          <li key={idx} className="text-xs text-slate-700 dark:text-white/75 font-light leading-relaxed bg-slate-50 dark:bg-black/40 border border-slate-200/50 dark:border-white/[0.03] p-2.5 rounded-lg flex items-center gap-1.5">
                            🛡️ {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 text-center space-y-3">
                  <Users className="w-8 h-8 text-slate-400 dark:text-white/20 mx-auto" />
                  <h4 className="text-sm font-semibold">Candidate profile not uploaded</h4>
                  <p className="text-xs text-slate-500 dark:text-white/40 max-w-sm mx-auto">Upload your resume to see personalized skill matches, certification recommendations, and custom projects for {companyName}.</p>
                </div>
              )}

              {/* General Description (Layer 1) */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-4">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" /> Corporate Profile Overview
                </h3>
                <p className="text-sm text-slate-700 dark:text-white/70 leading-relaxed font-light">
                  {intelligence?.description || company.description || 'Description currently loading...'}
                </p>
                
                {intelligence && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200/80 dark:border-white/[0.05]">
                    {intelligence.productsServices.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono text-slate-400 dark:text-white/20 uppercase">Products & Services</span>
                        <p className="text-xs text-slate-700 dark:text-white/70 font-light leading-relaxed">
                          {intelligence.productsServices.join(', ')}
                        </p>
                      </div>
                    )}
                    {intelligence.businessDomains.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono text-slate-400 dark:text-white/20 uppercase">Business Domains</span>
                        <p className="text-xs text-slate-700 dark:text-white/70 font-light leading-relaxed">
                          {intelligence.businessDomains.join(', ')}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: ENGINEERING & STACK (Layer 2) */}
          {activeTab === 'stack' && (
            <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
              <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <Code2 className="w-4 h-4" /> Engineering & Technology Stack
                </h3>
                {skillMatch > 0 && (
                  <span className="text-xs text-slate-500 dark:text-slate-200 dark:text-white/50 font-mono">
                    Experience Aligns with <strong className="text-[#00c781] font-bold">{skillMatch}%</strong> of Stack
                  </span>
                )}
              </div>

              {intelligence?.engineeringCulture && (
                <div className="bg-[#5b73ff]/5 border border-[#5b73ff]/15 p-4 rounded-xl space-y-1">
                  <span className="text-[10px] font-mono text-[#8c9eff] uppercase tracking-wider block">Engineering Culture Summary</span>
                  <p className="text-xs text-slate-700 dark:text-white/70 leading-relaxed font-light">{intelligence.engineeringCulture}</p>
                </div>
              )}

              {intelligence?.technologyStack ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  <div className="space-y-4">
                    {(intelligence.technologyStack.languages || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Programming Languages</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.languages || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-800 dark:text-white/80 font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(intelligence.technologyStack.frameworks || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Frameworks & Libraries</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.frameworks || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-800 dark:text-white/80 font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {intelligence.technologyStack.frontendStack && (intelligence.technologyStack.frontendStack || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Frontend Stack</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.frontendStack || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-blue-500/5 border border-blue-500/10 text-xs text-blue-400 font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    {(intelligence.technologyStack.cloudPlatforms || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Cloud Providers</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.cloudPlatforms || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-[#5b73ff]/5 border border-[#5b73ff]/10 text-xs text-[#8c9eff] font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(intelligence.technologyStack.databases || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Databases & Caching</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.databases || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-[#00c781]/5 border border-[#00c781]/10 text-xs text-[#48ffb0] font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {intelligence.technologyStack.backendStack && (intelligence.technologyStack.backendStack || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Backend Infrastructure</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.backendStack || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-emerald-500/5 border border-emerald-500/10 text-xs text-emerald-400 font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {intelligence.technologyStack.mobileStack && (intelligence.technologyStack.mobileStack || []).length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-wider block">Mobile Stack</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(intelligence.technologyStack.mobileStack || []).map((l: any, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded bg-indigo-500/5 border border-indigo-500/10 text-xs text-indigo-400 font-mono">{l}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-white/35 font-light">No technology telemetry parsed from active job listings yet.</p>
              )}
            </div>
          )}

          {/* TAB 3: HIRING & MARKET (Layer 3, Layer 14, Layer 13) */}
          {activeTab === 'hiring' && (
            <div className="space-y-8">
              
              {/* Layer 3: Hiring telemetry */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <LineChart className="w-4 h-4" /> Real-time Hiring Signals
                </h3>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Hiring Velocity</span>
                    <strong className="text-white text-base">{intelligence?.hiringVelocity || 0} posts/mo</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Hiring Trend</span>
                    <strong className="text-white text-base capitalize">{intelligence?.hiringTrend || 'Stable'}</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Remote percentage</span>
                    <strong className="text-[#00c781] text-base">{intelligence?.remotePercentage || 0}%</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Hybrid percentage</span>
                    <strong className="text-indigo-400 text-base">{intelligence?.hybridPercentage || 0}%</strong>
                  </div>
                </div>

                {intelligence?.historicalHiringPatterns && (
                  <div className="space-y-2">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Postings Volume Trend</span>
                    <div className="flex items-end gap-1.5 h-16 pt-4 border-b border-slate-200/80 dark:border-white/[0.05]">
                      {(intelligence.historicalHiringPatterns as any[]).map((pt: any, idx: number) => (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                          <div 
                            className="bg-[#5b73ff]/80 w-full rounded-t-sm"
                            style={{ height: `${Math.max(15, Math.min(48, pt.openingsCount * 2))}px` }}
                          />
                          <span className="text-[8px] font-mono text-slate-400 dark:text-white/20">{pt.year}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Layer 13: Comparative Market Intelligence */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-4">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> Competitor Comparison Matrix
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-white/35">
                        <th className="py-2.5 font-semibold">Company</th>
                        <th className="py-2.5 font-semibold">Difficulty</th>
                        <th className="py-2.5 font-semibold">Tech Match</th>
                        <th className="py-2.5 font-semibold">Remote %</th>
                        <th className="py-2.5 font-semibold">Growth Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      <tr className="text-white">
                        <td className="py-2.5 font-semibold text-[#5b73ff]">{companyName} (This)</td>
                        <td className="py-2.5">{estDiffScore}</td>
                        <td className="py-2.5">{skillMatch > 0 ? `${skillMatch}%` : 'N/A'}</td>
                        <td className="py-2.5">{intelligence?.remotePercentage || 0}%</td>
                        <td className="py-2.5 capitalize">{intelligence?.hiringTrend || 'Stable'}</td>
                      </tr>
                      <tr className="text-slate-500 dark:text-slate-200 dark:text-white/50">
                        <td className="py-2.5">Google</td>
                        <td className="py-2.5">9/10</td>
                        <td className="py-2.5">85%</td>
                        <td className="py-2.5">37%</td>
                        <td className="py-2.5">Increasing</td>
                      </tr>
                      <tr className="text-slate-500 dark:text-slate-200 dark:text-white/50">
                        <td className="py-2.5">Microsoft</td>
                        <td className="py-2.5">8/10</td>
                        <td className="py-2.5">82%</td>
                        <td className="py-2.5">41%</td>
                        <td className="py-2.5">Stable</td>
                      </tr>
                      <tr className="text-slate-500 dark:text-slate-200 dark:text-white/50">
                        <td className="py-2.5">Stripe</td>
                        <td className="py-2.5">8/10</td>
                        <td className="py-2.5">89%</td>
                        <td className="py-2.5">62%</td>
                        <td className="py-2.5">Increasing</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Layer 14: Corporate Timeline */}
              {intelligence?.timeline && intelligence.timeline.length > 0 && (
                <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-4">
                  <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                    <Milestone className="w-4 h-4" /> Corporate Milestones & History
                  </h3>
                  <div className="space-y-4 pl-3 relative border-l border-slate-200 dark:border-white/[0.08]">
                    {(intelligence.timeline as any[]).map((item: any, idx: number) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-[17px] top-1.5 w-2 h-2 rounded-full bg-[#5b73ff] border border-black" />
                        <span className="text-[10px] font-mono text-[#5b73ff] font-bold block">{item.year}</span>
                        <span className="text-xs text-slate-700 dark:text-white/70 font-light leading-relaxed">{item.event}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* TAB 4: INTERVIEWS & ATS (Layer 5, Layer 4) */}
          {activeTab === 'interviews' && (
            <div className="space-y-8">
              
              {/* Layer 5: Interview prep track */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                  <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                    <Brain className="w-4 h-4" /> Interview Preparation track
                  </h3>
                  <span className="text-xs font-mono text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/20 px-2 py-0.5 rounded-full capitalize">
                    Difficulty: {intelligence?.estimatedInterviewDifficulty || 'Medium'} ({estDiffScore})
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Total Rounds</span>
                    <strong className="text-white text-base">{intelligence?.typicalRounds != null ? `${intelligence.typicalRounds} rounds` : 'N/A'}</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Coding Rounds</span>
                    <strong className="text-white text-base">{intelligence?.codingRounds != null ? `${intelligence.codingRounds} rounds` : 'N/A'}</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">System Design</span>
                    <strong className="text-white text-base">{intelligence?.systemDesignRounds != null ? `${intelligence.systemDesignRounds} rounds` : 'N/A'}</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Behavioral</span>
                    <strong className="text-white text-base">{intelligence?.behavioralRounds != null ? `${intelligence.behavioralRounds} rounds` : 'N/A'}</strong>
                  </div>
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">OA Provider</span>
                    <strong className="text-white text-base">{intelligence?.oaProvider || 'None'}</strong>
                  </div>
                </div>

                {intelligence.interviewStages && (
                  <div className="space-y-2">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Standard loop stages flow</span>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      {(intelligence.interviewStages as string[]).map((stage: string, idx: number) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] text-white">
                            {stage}
                          </span>
                          {idx < (intelligence.interviewStages || []).length - 1 && <ChevronRight className="w-4 h-4 text-slate-400 dark:text-white/20" />}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {intelligence?.preparationTips && intelligence.preparationTips.length > 0 && (
                  <div className="space-y-3">
                    <span className="text-[10px] font-mono text-slate-400 dark:text-white/35 uppercase block">Preparation tips</span>
                    <ul className="space-y-2 text-xs text-slate-700 dark:text-white/70 font-light">
                      {(intelligence.preparationTips as string[]).map((tip: string, idx: number) => (
                        <li key={idx} className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-3 rounded-xl flex gap-2.5 items-start">
                          <CheckCircle2 className="w-4 h-4 text-[#5b73ff] mt-0.5 flex-shrink-0" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Layer 4: ATS Rules */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-4">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-4 h-4" /> ATS parsing & rules telemetry
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs text-slate-500 dark:text-slate-200 dark:text-white/50">
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">ATS Platform</span>
                    <p className="text-white text-xs">{intelligence?.atsProvider || 'Unknown'}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Resume strictness</span>
                    <p className="text-white text-xs capitalize">{intelligence?.resumeParsingStrictness || 'Moderate'}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Average Freshness</span>
                    <p className="text-white text-xs">{intelligence?.jobFreshnessDays || '0'} Days</p>
                  </div>
                </div>

                {intelligence?.knownApplicationFlow && intelligence.knownApplicationFlow.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/20 uppercase block">Known Application steps</span>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-600 dark:text-white/60">
                      {(intelligence.knownApplicationFlow as string[]).map((flow: string, i: number) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="bg-slate-100 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] p-1.5 rounded-lg">{flow}</span>
                          {i < (intelligence?.knownApplicationFlow?.length ?? 0) - 1 && <span>↓</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 5: COMPENSATION & HEALTH (Layer 6, Layer 8, Layer 9) */}
          {activeTab === 'comp' && (
            <div className="space-y-8">
              
              {/* Layer 6: Compensation details */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4" /> Compensation intelligence
                </h3>

                {intelligence?.compensation ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {intelligence.compensation.internSalary && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Intern Salary</span>
                        <strong className="text-white text-base">{intelligence.compensation.internSalary}</strong>
                      </div>
                    )}
                    {intelligence.compensation.newGradSalary && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">New Grad Salary</span>
                        <strong className="text-white text-base">{intelligence.compensation.newGradSalary}</strong>
                      </div>
                    )}
                    {intelligence.compensation.seniorSalary && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Senior Salary</span>
                        <strong className="text-white text-base">{intelligence.compensation.seniorSalary}</strong>
                      </div>
                    )}
                    {intelligence.compensation.bonus && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Typical Bonus</span>
                        <strong className="text-white text-sm">{intelligence.compensation.bonus}</strong>
                      </div>
                    )}
                    {intelligence.compensation.rsus && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Equity / RSUs</span>
                        <strong className="text-white text-sm">{intelligence.compensation.rsus}</strong>
                      </div>
                    )}
                    {intelligence.compensation.salarySource && (
                      <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-1">
                        <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Source Attribution</span>
                        <strong className="text-white text-xs">{intelligence.compensation.salarySource}</strong>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-white/35 font-light">No confirmed compensation details found in reliable channels.</p>
                )}
              </div>

              {/* Layer 8: Company Health */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                <h3 className="text-xs font-mono uppercase text-[#00c781] tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#00c781]" /> Factual Company Health
                </h3>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-6 font-mono text-xs text-slate-500 dark:text-slate-200 dark:text-white/50">
                  {intelligence?.funding && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Funding</span>
                      <p className="text-white text-xs">{intelligence.funding}</p>
                    </div>
                  )}
                  {intelligence?.ipoStatus && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">IPO Status</span>
                      <p className="text-white text-xs capitalize">{intelligence.ipoStatus}</p>
                    </div>
                  )}
                  {intelligence?.valuation && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Valuation</span>
                      <p className="text-white text-xs">{intelligence.valuation}</p>
                    </div>
                  )}
                  {intelligence?.revenue && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Revenue</span>
                      <p className="text-white text-xs">{intelligence.revenue}</p>
                    </div>
                  )}
                  {intelligence?.layoffs && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Layoffs</span>
                      <p className="text-white text-xs">{intelligence.layoffs}</p>
                    </div>
                  )}
                  {intelligence?.hiringFreeze !== undefined && (
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Hiring Freeze</span>
                      <p className="text-white text-xs flex items-center gap-1">
                        {intelligence.hiringFreeze ? <Ban className="w-3.5 h-3.5 text-rose-500" /> : <CheckCircle2 className="w-3.5 h-3.5 text-[#00c781]" />}
                        {intelligence.hiringFreeze ? 'Yes' : 'No'}
                      </p>
                    </div>
                  )}
                </div>

                {intelligence?.acquisitions && intelligence.acquisitions.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <span className="text-[9px] font-mono text-white/25 uppercase block">Recent Acquisitions</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(intelligence.acquisitions as string[]).map((acq: string, i: number) => (
                        <span key={i} className="px-2.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-600 dark:text-white/60">{acq}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Layer 9: Job Quality Details */}
              {intelligence?.jobQuality && (
                <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                    <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                      <Award className="w-4 h-4" /> Listing Quality & Reliability Indicators
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400 dark:text-white/35 font-mono">Job Quality Score:</span>
                      <span className="text-sm text-white font-bold bg-[#5b73ff]/10 border border-[#5b73ff]/25 px-2.5 py-1 rounded-xl">
                        {intelligence.jobQuality.overallScore}/10
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Remote flexibility</span>
                      <p className="text-white text-xs">{intelligence.jobQuality.remoteFlexibility}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Salary transparency</span>
                      <p className="text-white text-xs">{intelligence.jobQuality.salaryTransparency}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Response rate</span>
                      <p className="text-white text-xs">{intelligence.jobQuality.responseRate}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 dark:text-white/20 uppercase block">Duplicate freq</span>
                      <p className="text-white text-xs">{intelligence.jobQuality.duplicateFrequency}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Crawler & Quality Telemetry Card */}
              <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
                <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                  <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                    <Cpu className="w-4 h-4" /> Crawler Registry & Quality Score
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 dark:text-white/35 font-mono">Platform Health:</span>
                    <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                      companyExt.health_status === 'Healthy'
                        ? 'text-[#00c781] bg-[#00c781]/10 border-[#00c781]/25'
                        : companyExt.health_status === 'Inactive'
                        ? 'text-slate-500 dark:text-white/40 bg-slate-100 dark:bg-white/[0.02] border-slate-200 dark:border-white/[0.08]'
                        : 'text-amber-500 bg-amber-500/10 border-amber-500/25'
                    }`}>
                      {companyExt.health_status || 'Healthy'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Quality Score Breakdown */}
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-2">
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/30 uppercase block">Registry Quality Score</span>
                    <div className="flex items-baseline gap-1.5">
                      <strong className="text-white text-3xl font-display font-extrabold">{companyExt.quality_score !== undefined ? Math.round(companyExt.quality_score) : 75}</strong>
                      <span className="text-xs font-mono text-slate-500 dark:text-white/40">/100</span>
                    </div>
                    {companyExt.quality_score_breakdown && (
                      <div className="text-[9px] font-mono text-slate-400 dark:text-white/30 space-y-0.5 pt-1.5 border-t border-slate-200/80 dark:border-white/[0.05]">
                        <div className="flex justify-between">
                          <span>Careers Page:</span>
                          <span className="text-slate-600 dark:text-white/60">{(companyExt.quality_score_breakdown.careers_page_score || 0).toFixed(0)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>ATS Confidence:</span>
                          <span className="text-slate-600 dark:text-white/60">{(companyExt.quality_score_breakdown.ats_score || 0).toFixed(0)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Hiring Volume:</span>
                          <span className="text-slate-600 dark:text-white/60">{(companyExt.quality_score_breakdown.jobs_score || 0).toFixed(0)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Crawl Status:</span>
                          <span className="text-slate-600 dark:text-white/60">{(companyExt.quality_score_breakdown.health_score || 0).toFixed(0)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sync Settings */}
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-3 font-mono text-xs">
                    <span className="text-[9px] text-slate-400 dark:text-white/30 uppercase block">Crawl Priorities</span>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-white/40">Sync Interval:</span>
                        <span className="text-white font-bold">{companyExt.crawl_frequency_hours || 6} hrs</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-white/40">Hiring Freq:</span>
                        <span className="text-white capitalize">{companyExt.hiring_frequency || 'medium'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-white/40">Priority Class:</span>
                        <span className="text-white">Tier {companyExt.crawl_priority || 3}</span>
                      </div>
                      {companyExt.hiring_countries && companyExt.hiring_countries.length > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-white/40">Regions:</span>
                          <span className="text-white truncate max-w-[120px]">{companyExt.hiring_countries.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Crawl Statistics */}
                  <div className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-3 font-mono text-xs">
                    <span className="text-[9px] text-slate-400 dark:text-white/30 uppercase block">Crawl Statistics</span>
                    {companyExt.crawl_statistics ? (
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-white/40">Jobs Found:</span>
                          <span className="text-white font-bold">{companyExt.crawl_statistics.jobs_found || 0}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-white/40">Crawl Duration:</span>
                          <span className="text-white">{companyExt.crawl_statistics.crawl_duration || 0.0}s</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-white/40">Avg Latency:</span>
                          <span className="text-white">{companyExt.crawl_statistics.average_latency || 0.0}s</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-white/40">Last Success:</span>
                          <span className="text-white truncate max-w-[100px]">{companyExt.crawl_statistics.last_success ? new Date(companyExt.crawl_statistics.last_success * 1000).toLocaleDateString() : 'Never'}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-400 dark:text-white/30 italic">No telemetry recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 6: APPLICATION HISTORY (Layer 12) */}
          {activeTab === 'history' && (
            <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-6 space-y-6">
              <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5 border-b border-slate-200/80 dark:border-white/[0.06] pb-4">
                <Briefcase className="w-4 h-4" /> Internal Application Version History
              </h3>

              {!applicationHistory || applicationHistory.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <Briefcase className="w-8 h-8 text-slate-300 dark:text-white/10 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-white/40 max-w-sm mx-auto font-light">
                    No applications recorded for {companyName} yet. Start matching open roles below to build your submission history.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {applicationHistory.map((app: any, idx: number) => (
                    <div key={idx} className="bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/60 dark:border-white/[0.04] hover:border-slate-200 dark:border-white/10 transition-all p-4 rounded-xl space-y-3">
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <h4 className="text-xs font-semibold text-white leading-none">{app.jobTitle}</h4>
                          <span className="text-[9px] text-slate-400 dark:text-white/30 font-mono block">Applied: {new Date(app.appliedAt).toLocaleDateString()}</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/20">
                          {app.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] font-mono text-slate-500 dark:text-slate-200 dark:text-white/50">
                        <div>
                          <span className="text-slate-400 dark:text-white/20 block uppercase text-[8px]">Resume Used</span>
                          <span className="text-white text-xs">{app.resumeName}</span>
                        </div>
                        {app.coverLetter && (
                          <div>
                            <span className="text-slate-400 dark:text-white/20 block uppercase text-[8px]">Cover Letter Used</span>
                            <span className="text-white text-xs truncate max-w-xs block">Generated & Submitted</span>
                          </div>
                        )}
                      </div>

                      {app.interviewFeedback && (
                        <div className="bg-slate-50 dark:bg-black/40 border border-white/[0.02] p-2.5 rounded-lg text-xs font-light text-slate-600 dark:text-white/60">
                          <span className="font-mono text-[9px] text-[#5b73ff] uppercase block mb-1">Interview feedback</span>
                          {app.interviewFeedback}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Column: Open Opportunities & ATLAS Fit Metrics */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Fit Gauge block (Layer 11) */}
          <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-5 space-y-5">
            <h3 className="text-xs font-mono uppercase text-slate-500 dark:text-white/40 tracking-wider flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-[#5b73ff]" /> ATLAS Match Intelligence
            </h3>
            
            <div className="flex flex-col items-center py-4 border-y border-slate-200/60 dark:border-white/[0.04]">
              <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 uppercase tracking-widest block mb-2">Overall Fit Indicator</span>
              <div className="w-24 h-24 rounded-full border-4 border-dashed border-[#5b73ff]/20 flex flex-col items-center justify-center relative">
                <span className="text-3xl font-display font-extrabold text-white">{companyFit}%</span>
                <span className="text-[9px] font-mono text-[#50e3c2] mt-0.5">High Match</span>
              </div>
            </div>

            <div className="space-y-3 text-xs font-mono text-slate-600 dark:text-white/60">
              <div className="flex justify-between">
                <span>Skill Match:</span>
                <strong className="text-white">{skillMatch}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Culture Fit:</span>
                <strong className="text-white">{cultureMatch}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Career Growth:</span>
                <strong className="text-white">{careerGrowth}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Learning Potential:</span>
                <strong className="text-white">{learningPotential}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Competition Level:</span>
                <strong className="text-white text-orange-400">{competitionLevel}</strong>
              </div>
            </div>
          </div>

          {/* Opportunities list */}
          <div className="bg-white dark:bg-[#0f0f0f] border border-slate-200 dark:border-slate-200/80 dark:border-white/[0.06] rounded-2xl shadow-sm dark:shadow-none p-5 space-y-5">
            <h3 className="text-xs font-mono uppercase text-slate-500 dark:text-white/40 tracking-wider flex items-center justify-between">
              <span>Open Opportunities</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] text-[#5b73ff] bg-[#5b73ff]/10 font-bold border border-[#5b73ff]/20">
                {openJobs.length} Active
              </span>
            </h3>

            {openJobs.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <Briefcase className="w-8 h-8 text-white/15 mx-auto" />
                <p className="text-xs text-slate-400 dark:text-white/35 font-light">No active listings found for this company in our match pipeline.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {(openJobs as any[]).map((job: any) => {
                  const isExpanded = !!expandedJobs[job._id];
                  const hasMultipleOpenings = job.isGroup && job.openingsCount && job.openingsCount > 1;

                  const salaryStr = job.isGroup && job.minSalary !== undefined ? (() => {
                    const min = job.minSalary;
                    const max = job.maxSalary;
                    const currency = job.salaryCurrency || 'USD';
                    const interval = job.salaryInterval || 'yr';
                    const currSym = currency === 'USD' ? '$' : currency;
                    const formatNum = (num: number) => num >= 1000 ? `${num / 1000}k` : num.toString();
                    if (min !== undefined && max !== undefined) {
                      return min === max ? `${currSym}${formatNum(min)} / ${interval}` : `${currSym}${formatNum(min)} - ${currSym}${formatNum(max)} / ${interval}`;
                    }
                    return null;
                  })() : job.salary ? (() => {
                    const { min, max, currency, interval } = job.salary;
                    const currSym = currency === 'USD' ? '$' : (currency || '');
                    const formatNum = (num: number) => num >= 1000 ? `${num / 1000}k` : num.toString();
                    if (min !== undefined && max !== undefined) {
                      return min === max ? `${currSym}${formatNum(min)} / ${interval}` : `${currSym}${formatNum(min)} - ${currSym}${formatNum(max)} / ${interval}`;
                    }
                    return null;
                  })() : null;

                  return (
                    <div 
                      key={job._id}
                      className="p-4 rounded-xl border border-slate-200/60 dark:border-white/[0.04] bg-slate-50/50 dark:bg-white/[0.01] hover:bg-slate-100 dark:bg-white/[0.02] hover:border-slate-200 dark:border-white/10 transition-all space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex justify-between items-start gap-4">
                          <h4 className="text-xs font-semibold text-white hover:text-[#5b73ff] transition-all leading-tight flex items-center gap-2">
                            <span>{job.title}</span>
                            {hasMultipleOpenings && (
                              <span className="px-1.5 py-0.5 rounded text-[8px] font-bold font-mono bg-[#5b73ff]/20 text-[#7a93ff] border border-[#5b73ff]/30">
                                {job.openingsCount} Openings
                              </span>
                            )}
                          </h4>
                          
                          {job.match && (
                            <div className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold flex-shrink-0 flex items-center justify-center ${
                              job.match.matchScore >= 80 
                                ? 'text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/25' 
                                : 'text-amber-500 bg-amber-500/10 border border-amber-500/25'
                            }`}>
                              {job.match.matchScore.toFixed(0)}%
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[9px] font-mono text-slate-400 dark:text-white/30">
                          <span className="flex items-center gap-0.5">
                            <MapPin className="w-3 h-3 text-white/15" /> {job.location}
                          </span>
                          {job.employmentType && <span>·</span>}
                          {job.employmentType && <span>{job.employmentType}</span>}
                          {salaryStr && <span>·</span>}
                          {salaryStr && <span className="text-[#00c781]">💰 {salaryStr}</span>}
                        </div>
                      </div>

                      {job.match?.fitExplanation && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-200 dark:text-white/50 leading-relaxed font-light bg-black/30 p-2.5 rounded-lg border border-white/[0.02]">
                          {job.match.fitExplanation}
                        </p>
                      )}

                      {/* Collapsible individual openings */}
                      {hasMultipleOpenings && isExpanded && job.allOpenings && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.04] space-y-2 mt-2">
                          <div className="text-[9px] uppercase font-mono tracking-wider text-slate-500 dark:text-white/40 mb-1">Group Openings:</div>
                          {job.allOpenings.map((op: any, opIdx: number) => (
                            <div key={op._id} className="flex items-center justify-between p-2 rounded-lg bg-black/45 border border-white/[0.02] text-[10px]">
                              <div className="space-y-0.5">
                                <div className="text-slate-800 dark:text-white/80 font-medium">Opening #{opIdx + 1} ({op.location})</div>
                                <div className="text-slate-400 dark:text-white/30 font-mono text-[9px]">Posted {new Date(op.datePosted * 1000).toLocaleDateString()}</div>
                              </div>
                              <a
                                href={op.url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2 py-1 rounded bg-[#5b73ff] hover:opacity-90 text-white font-semibold text-[9px]"
                              >
                                Apply
                              </a>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.04] mt-2 justify-between">
                        <div className="flex items-center gap-2">
                          {job.match ? (
                            <Link
                              href="/results"
                              className="flex items-center gap-1 text-[10px] font-mono text-[#5b73ff] hover:underline"
                            >
                              <PlayCircle className="w-3.5 h-3.5" /> Practice & Tailor
                            </Link>
                          ) : (
                            <span className="text-[9px] font-mono text-slate-400 dark:text-white/20">No matching sync</span>
                          )}

                          {hasMultipleOpenings && (
                            <button
                              onClick={() => setExpandedJobs(prev => ({ ...prev, [job._id]: !isExpanded }))}
                              className="text-[9px] font-mono text-slate-500 dark:text-white/40 hover:text-slate-700 dark:text-white/70 transition-all flex items-center gap-0.5 border border-slate-200 dark:border-white/10 px-1.5 py-0.5 rounded"
                            >
                              {isExpanded ? 'Hide Openings' : 'View Openings'}
                            </button>
                          )}
                        </div>

                        {!hasMultipleOpenings && (
                          <a 
                            href={job.url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg text-[10px] font-semibold text-white bg-slate-100 dark:bg-white/[0.04] hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.06] hover:border-white/20 transition-all font-mono uppercase tracking-wider"
                          >
                            Apply External
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
