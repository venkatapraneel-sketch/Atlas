'use client'

import { useState, useTransition } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../../convex/_generated/api'
import { fetchWithAuth } from '@/lib/api/client'
import { 
  Building2, MapPin, Globe, Users, Clock, Sparkles, CheckCircle2, 
  ArrowLeft, Brain, Cpu, Briefcase, GraduationCap, Code2, 
  ShieldAlert, RefreshCw, Loader2, PlayCircle, HelpCircle, Gauge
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
        // Reload details by triggering a state refresh or wait for Convex update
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
        <span className="ml-3 text-sm text-white/50 font-mono">Assembling corporate intelligence records...</span>
      </div>
    )
  }

  if (details === null) {
    return (
      <div className="max-w-md mx-auto text-center py-16 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-8 space-y-6">
        <ShieldAlert className="w-12 h-12 text-[#5b73ff] mx-auto opacity-55" />
        <h2 className="text-xl font-bold">Workspace Not Found</h2>
        <p className="text-white/40 text-sm">The requested company ID could not be matched with our canonical intelligence layers.</p>
        <button
          onClick={() => router.push('/companies')}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-colors"
        >
          Back to Directory
        </button>
      </div>
    )
  }

  const { company, intelligence, openJobs } = details
  const companyName = intelligence?.canonicalName || company.name

  // Metrics list
  const metrics = intelligence ? [
    { name: 'Hiring Score', data: intelligence.analytics.hiringScore, color: 'text-[#5b73ff] bg-[#5b73ff]/10' },
    { name: 'Engineering Hiring', data: intelligence.analytics.engineeringHiringScore, color: 'text-[#00c781] bg-[#00c781]/10' },
    { name: 'AI/ML Focus', data: intelligence.analytics.aiHiringScore, color: 'text-purple-500 bg-purple-500/10' },
    { name: 'Internship Index', data: intelligence.analytics.internshipFriendliness, color: 'text-amber-500 bg-amber-500/10' },
    { name: 'New Grad Rating', data: intelligence.analytics.newGradFriendliness, color: 'text-indigo-400 bg-indigo-400/10' },
    { name: 'Career Growth', data: intelligence.analytics.careerGrowthScore, color: 'text-rose-500 bg-rose-500/10' },
    { name: 'Difficulty Index', data: intelligence.analytics.applicationCompetitiveness, color: 'text-teal-400 bg-teal-400/10' },
  ] : []

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 select-text">
      
      {/* Back Button */}
      <Link 
        href="/companies"
        className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors font-mono uppercase tracking-wider"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Company Directory
      </Link>

      {/* Header Profile Card */}
      <div className="relative bg-gradient-to-br from-[#0f0f0f] to-[#0a0a0a] border border-white/[0.06] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden">
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-[radial-gradient(circle_at_center,rgba(91,115,255,0.06),transparent_70%)] pointer-events-none -z-10" />
        
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {/* Logo container */}
          <div className="w-20 h-20 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-center justify-center font-display font-black text-3xl text-white/70 overflow-hidden relative">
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
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">{companyName}</h1>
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
            </div>
            
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-mono text-white/40">
              {intelligence?.headquarters && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-white/20" /> {intelligence.headquarters}
                </span>
              )}
              {intelligence?.foundedYear && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-white/20" /> Founded {intelligence.foundedYear}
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

        {/* Enrichment trigger */}
        <div className="flex flex-col items-end gap-2 w-full md:w-auto">
          <button
            onClick={handleManualEnrich}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] text-sm text-white/70 hover:text-white hover:border-white/20 hover:bg-white/[0.02] disabled:opacity-55 disabled:cursor-not-allowed transition-all font-semibold w-full md:w-auto justify-center"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Syncing...' : 'Sync Intelligence'}
          </button>
          {successMsg && <span className="text-[10px] text-[#00c781] font-mono">{successMsg}</span>}
          {errorMsg && <span className="text-[10px] text-rose-500 font-mono">{errorMsg}</span>}
        </div>
      </div>

      {/* Structured Explainable Analytics Gauges */}
      {intelligence?.analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {metrics.map((m) => (
            <div 
              key={m.name} 
              className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-4 flex flex-col justify-between hover:border-white/10 transition-all group relative cursor-help"
            >
              {/* Tooltip trigger explanation */}
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                <HelpCircle className="w-3.5 h-3.5 text-white/20" />
              </div>

              <span className="text-[10px] font-mono text-white/30 uppercase tracking-wider block">{m.name}</span>
              <div className="my-3 flex items-baseline gap-1.5">
                <span className="text-3xl font-display font-extrabold text-white">{m.data.score.toFixed(0)}</span>
                <span className="text-xs font-mono text-white/40">%</span>
              </div>
              <span className="text-[9px] font-mono text-white/35 block leading-tight">
                Confidence: <strong className="text-white/60">{(m.data.confidence * 100).toFixed(0)}%</strong>
              </span>

              {/* Hover explainability details panel */}
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 bg-black/95 border border-white/10 p-3 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none z-30 transition-all duration-200">
                <h4 className="text-[10px] font-mono uppercase text-[#5b73ff] mb-1 font-bold">Explainable Intelligence</h4>
                <p className="text-[11px] text-white/70 leading-relaxed font-light">{m.data.reasoning}</p>
                <div className="mt-2 text-[9px] font-mono text-white/40 flex justify-between">
                  <span>Method: Deterministic + AI</span>
                  <span>Confidence: {m.data.confidence.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Grid layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Columns (Facts, Stack, Interview prep) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Overview Profile */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
              <Building2 className="w-4 h-4" /> Corporate Intelligence Overview
            </h3>
            
            <p className="text-sm text-white/70 leading-relaxed font-light">
              {intelligence?.description || company.description || 'Corporate overview currently loading. Aggregating fact indicators...'}
            </p>

            {intelligence && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/[0.05]">
                {intelligence.productsServices.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-white/20 uppercase">Products & Services</span>
                    <p className="text-xs text-white/70 leading-relaxed font-light">
                      {intelligence.productsServices.join(', ')}
                    </p>
                  </div>
                )}
                {intelligence.businessDomains.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-white/20 uppercase">Business Domains</span>
                    <p className="text-xs text-white/70 leading-relaxed font-light">
                      {intelligence.businessDomains.join(', ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Technology Stack Extraction */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
            <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
              <Code2 className="w-4 h-4" /> Aggregated Technology Stack
            </h3>
            
            {!intelligence?.technologyStack ? (
              <p className="text-xs text-white/35 font-light">No technology telemetry parsed from active job listings yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Languages & Frameworks */}
                <div className="space-y-4">
                  {intelligence.technologyStack.languages.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Programming Languages</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.technologyStack.languages.map((l, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-xs text-white/80 font-mono">{l}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {intelligence.technologyStack.frameworks.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Frameworks & Libraries</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.technologyStack.frameworks.map((l, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-xs text-white/80 font-mono">{l}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Cloud & Databases */}
                <div className="space-y-4">
                  {intelligence.technologyStack.cloudPlatforms.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Cloud Providers</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.technologyStack.cloudPlatforms.map((l, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-[#5b73ff]/5 border border-[#5b73ff]/10 text-xs text-[#8c9eff] font-mono">{l}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {intelligence.technologyStack.databases.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Databases & Analytics</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.technologyStack.databases.map((l, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-[#00c781]/5 border border-[#00c781]/10 text-xs text-[#48ffb0] font-mono">{l}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* Interview Preparation Intelligence */}
          {intelligence && (
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
              <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                <Brain className="w-4 h-4" /> Interview Process Intelligence
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Interview loop stages */}
                <div className="md:col-span-1 space-y-4">
                  <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Standard Loop Stages</span>
                  <div className="space-y-3 relative pl-3 border-l border-white/[0.06]">
                    {intelligence.interviewStages.map((stage, idx) => (
                      <div key={idx} className="relative space-y-1">
                        <div className="absolute -left-[16px] top-1 w-2 h-2 rounded-full bg-[#5b73ff] border border-black" />
                        <h4 className="text-xs font-semibold text-white leading-none">{stage}</h4>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Topics & Expectations */}
                <div className="md:col-span-2 space-y-4">
                  {intelligence.commonTechnicalTopics.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Technical Topics Checked</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.commonTechnicalTopics.map((topic, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-xs text-white/70">{topic}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {intelligence.behavioralFocus.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Behavioral Focus & Values</span>
                      <div className="flex flex-wrap gap-1.5">
                        {intelligence.behavioralFocus.map((v, i) => (
                          <span key={i} className="px-2.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-xs text-white/70">{v}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {intelligence.codingExpectations && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">Coding expectations</span>
                      <p className="text-xs text-white/60 font-light leading-relaxed">{intelligence.codingExpectations}</p>
                    </div>
                  )}

                  {intelligence.systemDesignExpectations && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-mono text-white/25 uppercase tracking-wider block">System design depth</span>
                      <p className="text-xs text-white/60 font-light leading-relaxed">{intelligence.systemDesignExpectations}</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ATS Technical details */}
          {intelligence && (
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-mono uppercase text-[#5b73ff] tracking-wider flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> ATS Technical Telemetry
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs text-white/50">
                <div className="space-y-1">
                  <span className="text-[9px] text-white/20 uppercase block">ATS Platform</span>
                  <p className="text-white text-xs">{intelligence.atsProvider || 'Unknown'}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-white/20 uppercase block">Average Job Freshness</span>
                  <p className="text-white text-xs">{intelligence.jobFreshnessDays || '0'} Days</p>
                </div>
                <div className="space-y-1 col-span-1 md:col-span-3">
                  <span className="text-[9px] text-white/20 uppercase block">Ingested URL Patterns</span>
                  <div className="space-y-1">
                    {intelligence.applicationUrlPatterns.map((pat, idx) => (
                      <p key={idx} className="text-white/60 text-[10px] break-all border-b border-white/[0.03] pb-1 last:border-0">{pat}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right Column (Active Opportunities & Matches) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5 space-y-5">
            <h3 className="text-xs font-mono uppercase text-white/40 tracking-wider flex items-center justify-between">
              <span>Open Opportunities</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] text-[#5b73ff] bg-[#5b73ff]/10 font-bold border border-[#5b73ff]/20">
                {openJobs.length} Active
              </span>
            </h3>

            {openJobs.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <Briefcase className="w-8 h-8 text-white/15 mx-auto" />
                <p className="text-xs text-white/35 font-light">No active listings found for this company in our match pipeline.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {openJobs.map((job) => (
                  <div 
                    key={job._id}
                    className="p-4 rounded-xl border border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.02] hover:border-white/10 transition-all space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex justify-between items-start gap-4">
                        <h4 className="text-xs font-semibold text-white hover:text-[#5b73ff] transition-all leading-tight">
                          {job.title}
                        </h4>
                        
                        {/* Match score bubble if user match details are compiled */}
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

                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[9px] font-mono text-white/30">
                        <span className="flex items-center gap-0.5">
                          <MapPin className="w-3 h-3 text-white/15" /> {job.location}
                        </span>
                        {job.employmentType && <span>·</span>}
                        {job.employmentType && <span>{job.employmentType}</span>}
                      </div>
                    </div>

                    {/* Quick match fit explanation */}
                    {job.match?.fitExplanation && (
                      <p className="text-[10px] text-white/50 leading-relaxed font-light bg-black/30 p-2.5 rounded-lg border border-white/[0.02]">
                        {job.match.fitExplanation}
                      </p>
                    )}

                    {/* Apply actions */}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04] mt-2 justify-between">
                      {job.match ? (
                        <Link
                          href="/results"
                          className="flex items-center gap-1 text-[10px] font-mono text-[#5b73ff] hover:underline"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Practice & Tailor
                        </Link>
                      ) : (
                        <span className="text-[9px] font-mono text-white/20">No matching sync</span>
                      )}

                      <a 
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg text-[10px] font-semibold text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/20 transition-all font-mono uppercase tracking-wider"
                      >
                        Apply External
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
