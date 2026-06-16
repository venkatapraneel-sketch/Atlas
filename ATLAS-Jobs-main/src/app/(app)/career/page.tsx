'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth, useUser } from '@clerk/nextjs'
import { useQuery, useMutation } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { 
  Sparkles, FileText, Layers, Activity, TrendingUp, Compass, 
  Trash2, Play, CheckCircle2, AlertCircle, XCircle, Plus, 
  Award, Info, ExternalLink, Clock, ArrowRight, Check, X, Edit2, Download, Copy
} from 'lucide-react'
import { fetchWithAuth } from '@/lib/api/client'
import { MatchScoreRing } from '@/components/jobs/FitAnalysisModal'

export default function CareerPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTabParam = searchParams.get('tab') || 'dashboard'
  
  const [activeTab, setActiveTab] = useState(activeTabParam)
  const { user } = useUser()
  const { getToken } = useAuth()
  
  // Update query string on tab change
  const handleTabChange = (tabName: string) => {
    setActiveTab(tabName)
    router.push(`/career?tab=${tabName}`)
  }

  useEffect(() => {
    if (activeTabParam !== activeTab) {
      setActiveTab(activeTabParam)
    }
  }, [activeTabParam])

  // Convex Queries
  const clerkId = user?.id ?? ''
  const careerProfile = useQuery((api as any).career.getCareerProfile, clerkId ? { clerkId } : 'skip')
  const resumeVersions = useQuery((api as any).career.listResumeVersions, clerkId ? { clerkId } : 'skip')
  const coverLetters = useQuery((api as any).career.listCoverLetters, clerkId ? { clerkId } : 'skip')
  const interviewSessions = useQuery((api as any).career.listInterviewSessions, clerkId ? { clerkId } : 'skip')
  const recommendations = useQuery((api as any).career.listRecommendations, clerkId ? { clerkId } : 'skip')
  const opportunities = useQuery((api as any).career.listOpportunities, clerkId ? { clerkId } : 'skip')
  const analyticsData = useQuery((api as any).career.getCareerAnalytics, clerkId ? { clerkId } : 'skip')
  const draftProfile = useQuery((api as any).profiles.getDraft, clerkId ? { clerkId } : 'skip')
  const verifiedProfile = useQuery((api as any).profiles.getVerified, clerkId ? { clerkId } : 'skip')
  
  const activeProfile = verifiedProfile || draftProfile
  const resumeId = activeProfile?.resumeId ?? ''

  // Convex Mutations
  const setActiveVersion = useMutation((api as any).career.setActiveResumeVersion)
  const deleteVersion = useMutation((api as any).career.deleteResumeVersion)
  const deleteCoverLetter = useMutation((api as any).career.deleteCoverLetter)
  const dismissOpportunity = useMutation((api as any).career.dismissOpportunity)
  const updateRecStatus = useMutation((api as any).career.updateRecommendationStatus)
  const markOpportunitySeen = useMutation((api as any).career.markOpportunitySeen)

  // 1. Resume Optimization States
  const [selectedJobId, setSelectedJobId] = useState('')
  const [optLoading, setOptLoading] = useState(false)
  const [optResult, setOptResult] = useState<any>(null)
  const [optError, setOptError] = useState('')
  const [acceptingBullet, setAcceptingBullet] = useState<number | null>(null)
  
  // 2. Cover Letter States
  const [clJobId, setClJobId] = useState('')
  const [clTemplate, setClTemplate] = useState('professional')
  const [clLoading, setClLoading] = useState(false)
  const [clResult, setClResult] = useState<any>(null)
  const [clError, setClError] = useState('')
  const [clCopySuccess, setClCopySuccess] = useState(false)

  // 3. Mock Interview States
  const [intJobId, setIntJobId] = useState('')
  const [intLoading, setIntLoading] = useState(false)
  const [intSession, setIntSession] = useState<any>(null)
  const [intError, setIntError] = useState('')
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [timer, setTimer] = useState(0)
  const [timerActive, setTimerActive] = useState(false)
  const [submittingInt, setSubmittingInt] = useState(false)
  const [intFeedback, setIntFeedback] = useState<any>(null)

  // Timer logic for Interview prep
  useEffect(() => {
    let interval: any = null
    if (timerActive) {
      interval = setInterval(() => {
        setTimer((prev) => prev + 1)
      }, 1000)
    } else {
      clearInterval(interval)
    }
    return () => clearInterval(interval)
  }, [timerActive])

  // Call API for resume optimization
  const triggerResumeOptimization = async () => {
    if (!resumeId || !selectedJobId) {
      setOptError('Please select a target job first.')
      return
    }
    setOptLoading(true)
    setOptError('')
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/career/resume/optimize', token, {
        method: 'POST',
        body: JSON.stringify({ resumeId, jobId: selectedJobId })
      })
      setOptResult(data)
    } catch (err: any) {
      setOptError(err.message || 'Failed to optimize resume.')
    } finally {
      setOptLoading(false)
    }
  }

  // Call API for cover letter generation
  const triggerCoverLetterGeneration = async () => {
    if (!clJobId) {
      setClError('Please select a job target.')
      return
    }
    setClLoading(true)
    setClError('')
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/career/cover-letter/generate', token, {
        method: 'POST',
        body: JSON.stringify({ jobId: clJobId, template: clTemplate })
      })
      setClResult(data)
    } catch (err: any) {
      setClError(err.message || 'Failed to generate cover letter.')
    } finally {
      setClLoading(false)
    }
  }

  // Call API for interview session generation
  const triggerInterviewGeneration = async () => {
    if (!intJobId) {
      setIntError('Please select a target job first.')
      return
    }
    setIntLoading(true)
    setIntError('')
    setIntFeedback(null)
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/career/interview/generate', token, {
        method: 'POST',
        body: JSON.stringify({ jobId: intJobId })
      })
      setIntSession(data)
      setCurrentQuestionIndex(0)
      setAnswers({})
      setTimer(0)
      setTimerActive(true)
    } catch (err: any) {
      setIntError(err.message || 'Failed to generate interview prep.')
    } finally {
      setIntLoading(false)
    }
  }

  // Submit interview answers
  const submitInterviewAnswers = async () => {
    if (!intSession) return
    setSubmittingInt(true)
    setTimerActive(false)
    try {
      const token = await getToken()
      const answerPayload = intSession.questions.map((q: any) => ({
        questionId: q.id,
        answerText: answers[q.id] || "No answer provided."
      }))
      const data = await fetchWithAuth('/career/interview/feedback', token, {
        method: 'POST',
        body: JSON.stringify({ jobId: intSession.jobId, answers: answerPayload })
      })
      setIntFeedback(data)
      setIntSession(null)
    } catch (err: any) {
      setIntError(err.message || 'Failed to grade interview.')
      setTimerActive(true)
    } finally {
      setSubmittingInt(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setClCopySuccess(true)
    setTimeout(() => setClCopySuccess(false), 2000)
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white space-y-10">
      
      {/* Title Header */}
      <div className="relative p-8 rounded-3xl bg-[#0f0f0f]/60 border border-white/[0.04] backdrop-blur-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 overflow-hidden">
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-[#5b73ff]/10 rounded-full blur-[80px] -z-10" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-[#00c781]/5 rounded-full blur-[80px] -z-10" />
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-white/80 to-white/60 bg-clip-text text-transparent">
            ATLAS Career Copilot
          </h1>
          <p className="text-white/40 mt-2 text-sm max-w-2xl leading-relaxed">
            Your intelligence center for resume version control, targeted cover letters, structured mock interview practice, and real-time career insights.
          </p>
        </div>
        <div className="flex gap-2">
          {['dashboard', 'resume', 'cover-letter', 'interview', 'analytics', 'radar'].map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-300 ${
                activeTab === tab 
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#475df5] text-white shadow-lg shadow-[#5b73ff]/20'
                  : 'bg-white/[0.02] border border-white/[0.05] text-white/50 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {tab.replace('-', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Main Tab Render Grid */}
      <div className="grid grid-cols-1 gap-8">

        {/* 1. DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              
              {/* Health Score Ring Card */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 flex flex-col items-center justify-center text-center relative group">
                <div className="absolute top-3 right-3 text-white/20"><Activity className="w-5 h-5" /></div>
                <span className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-4">Career Health</span>
                <MatchScoreRing score={careerProfile?.careerHealth ?? 75} />
                <h3 className="font-display font-extrabold text-2xl mt-4">{careerProfile?.careerHealth ?? 75}%</h3>
                <p className="text-white/35 text-[10px] mt-1">Aggregated job market readiness indicator.</p>
              </div>

              {/* Resume Quality Ring Card */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 flex flex-col items-center justify-center text-center relative">
                <div className="absolute top-3 right-3 text-white/20"><FileText className="w-5 h-5" /></div>
                <span className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-4">ATS Quality</span>
                <MatchScoreRing score={careerProfile?.atsScore ?? 80} />
                <h3 className="font-display font-extrabold text-2xl mt-4">{careerProfile?.atsScore ?? 80}%</h3>
                <p className="text-white/35 text-[10px] mt-1">Estimates candidate credentials ATS parse compliance.</p>
              </div>

              {/* Interview Readiness Ring Card */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 flex flex-col items-center justify-center text-center relative">
                <div className="absolute top-3 right-3 text-white/20"><Sparkles className="w-5 h-5" /></div>
                <span className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-4">Interview Readiness</span>
                <MatchScoreRing score={careerProfile?.interviewReadiness ?? 70} />
                <h3 className="font-display font-extrabold text-2xl mt-4">{careerProfile?.interviewReadiness ?? 70}%</h3>
                <p className="text-white/35 text-[10px] mt-1">Coaching rating score from graded mocks.</p>
              </div>

              {/* Profile Completeness Ring Card */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 flex flex-col items-center justify-center text-center relative">
                <div className="absolute top-3 right-3 text-white/20"><Layers className="w-5 h-5" /></div>
                <span className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-4">Profile Completion</span>
                <MatchScoreRing score={careerProfile?.profileCompleteness ?? 85} />
                <h3 className="font-display font-extrabold text-2xl mt-4">{careerProfile?.profileCompleteness ?? 85}%</h3>
                <p className="text-white/35 text-[10px] mt-1">Completeness of experiences, projects & skills.</p>
              </div>

            </div>

            {/* Dashboard Lists: Recommendations & Opportunities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Recommendations Card */}
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
                <h3 className="font-display text-xl font-bold flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#5b73ff]" /> Priority Recommendations
                </h3>
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                  {recommendations && recommendations.length > 0 ? (
                    recommendations.map((rec: any) => (
                      <div key={rec._id} className="bg-white/[0.02] border border-white/[0.04] p-4 rounded-2xl flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                            rec.priority === 'high' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {rec.priority} Priority
                          </span>
                          <span className="text-white/25 text-[10px] uppercase font-mono">{rec.recommendationType}</span>
                        </div>
                        <p className="text-xs text-white/70">{rec.reason}</p>
                        <div className="flex items-center justify-between text-[10px] text-white/40 border-t border-white/[0.04] pt-2 mt-1">
                          <span>Confidence: {Math.round(rec.confidence * 100)}%</span>
                          <span>Impact: {rec.expectedImpact}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-white/30 text-xs italic">No copilot suggestions yet. Run a match or edit profile to compile recommendations.</p>
                  )}
                </div>
              </div>

              {/* Radar Opportunity alerts */}
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
                <h3 className="font-display text-xl font-bold flex items-center gap-2">
                  <Compass className="w-5 h-5 text-[#00c781]" /> Opportunity Radar
                </h3>
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                  {opportunities && opportunities.filter((o: any) => !o.dismissed).length > 0 ? (
                    opportunities.filter((o: any) => !o.dismissed).map((alert: any) => (
                      <div key={alert._id} className="bg-white/[0.02] border border-white/[0.04] p-4 rounded-2xl flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs text-white/70 leading-relaxed">{alert.reason}</p>
                          <div className="flex flex-wrap gap-1">
                            {alert.newSkillsUnlocked.map((s: any, idx: number) => (
                              <span key={idx} className="bg-[#00c781]/10 text-[#00c781] text-[9px] px-1.5 py-0.5 rounded font-mono">
                                + {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button 
                          onClick={() => dismissOpportunity({ id: alert._id })}
                          className="text-white/30 hover:text-red-400 p-1 hover:bg-white/[0.04] rounded-lg transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-white/30 text-xs italic">All alerts cleared. Opportunity radar is scanning for new matches.</p>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* 2. RESUME STUDIO VIEW */}
        {activeTab === 'resume' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Target Job selection & action */}
              <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-6">
                <h3 className="font-display text-lg font-bold">Optimize for Job Target</h3>
                <p className="text-xs text-white/40">
                  Select a target jobId to estimate ATS score, check keyword density match gaps, and rephrase bullet points.
                </p>
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1">Target Job ID</label>
                    <input 
                      type="text" 
                      placeholder="e.g. job_123"
                      value={selectedJobId}
                      onChange={(e) => setSelectedJobId(e.target.value)}
                      className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white"
                    />
                  </div>
                  <button
                    onClick={triggerResumeOptimization}
                    disabled={optLoading}
                    className="w-full bg-[#5b73ff] hover:bg-[#475df5] disabled:bg-[#5b73ff]/40 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-md"
                  >
                    {optLoading ? 'Analyzing Stack...' : 'Run Optimization'}
                  </button>
                </div>
                {optError && (
                  <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{optError}</span>
                  </div>
                )}
              </div>

              {/* Versions List */}
              <div className="md:col-span-2 bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
                <h3 className="font-display text-lg font-bold">Resume Versions History</h3>
                <div className="space-y-3">
                  {resumeVersions && resumeVersions.length > 0 ? (
                    resumeVersions.map((version: any) => (
                      <div key={version._id} className={`p-4 rounded-2xl border flex items-center justify-between ${
                        version.isActive 
                          ? 'bg-[#5b73ff]/10 border-[#5b73ff]/30' 
                          : 'bg-white/[0.01] border-white/[0.04]'
                      }`}>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold">{version.versionName}</h4>
                            {version.isActive && (
                              <span className="bg-[#5b73ff]/20 text-[#5b73ff] text-[9px] px-2 py-0.5 rounded font-mono uppercase font-bold">Active</span>
                            )}
                          </div>
                          <p className="text-[10px] text-white/35 font-mono">
                            Created From: {version.createdFrom} | Target: {version.targetCompany ?? 'Global'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {!version.isActive && (
                            <button
                              onClick={() => setActiveVersion({ clerkId, versionId: version._id })}
                              className="bg-white/5 hover:bg-white/10 text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold"
                            >
                              Restore
                            </button>
                          )}
                          <button
                            onClick={() => deleteVersion({ versionId: version._id })}
                            className="text-white/30 hover:text-red-400 p-1.5 rounded-lg hover:bg-white/[0.03] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-white/30 text-xs italic">No resume versions tracked. Save optimizations to create version backups.</p>
                  )}
                </div>
              </div>

            </div>

            {/* Optimization recommendations results */}
            {optResult && (
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                  <div>
                    <h3 className="font-display text-xl font-bold">ATS Alignment Results</h3>
                    <p className="text-xs text-white/45 mt-1">Recommended adjustments to maximize job compatibility scores.</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-white/40 block uppercase tracking-wider font-mono">Estimated ATS Score</span>
                    <span className="font-display font-extrabold text-2xl text-[#00c781]">{optResult.atsScoreEstimate}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* Missing Skills list */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Missing Required Keywords</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {optResult.missingSkills.map((skill: string, idx: number) => (
                        <span key={idx} className="bg-red-500/10 text-red-400 text-[10px] px-2.5 py-1 rounded-lg border border-red-500/10">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Bullet points optimization */}
                  <div className="md:col-span-2 space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Quantification & Bullet Suggestions</h4>
                    <div className="space-y-4">
                      {optResult.quantificationSuggestions.map((item: any, idx: number) => (
                        <div key={idx} className="bg-white/[0.02] border border-white/[0.04] p-5 rounded-2xl space-y-3">
                          <div className="flex justify-between items-start gap-4">
                            <div className="space-y-1">
                              <span className="text-[10px] text-white/40 font-mono block">REASON: {item.reason}</span>
                            </div>
                            <span className="text-[10px] text-emerald-400 font-mono shrink-0">Impact: {item.expectedImpact}</span>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="bg-red-500/5 border border-red-500/10 p-3 rounded-xl space-y-1">
                              <span className="text-[9px] text-red-400/60 font-mono block uppercase">Original Text</span>
                              <p className="text-white/60 line-through">{item.original}</p>
                            </div>
                            <div className="bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl space-y-1">
                              <span className="text-[9px] text-emerald-400/60 font-mono block uppercase">Suggested Draft</span>
                              <p className="text-white">{item.suggested}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. COVER LETTERS VIEW */}
        {activeTab === 'cover-letter' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Inputs */}
              <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-6">
                <h3 className="font-display text-lg font-bold">Draft Custom Cover Letter</h3>
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1">Target Job ID</label>
                    <input 
                      type="text" 
                      placeholder="e.g. job_123"
                      value={clJobId}
                      onChange={(e) => setClJobId(e.target.value)}
                      className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1">Template Style</label>
                    <select
                      value={clTemplate}
                      onChange={(e) => setClTemplate(e.target.value)}
                      className="w-full bg-[#141414] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white"
                    >
                      <option value="professional">Professional</option>
                      <option value="confident">Confident / High Impact</option>
                      <option value="concise">Concise / Executive</option>
                    </select>
                  </div>
                  <button
                    onClick={triggerCoverLetterGeneration}
                    disabled={clLoading}
                    className="w-full bg-[#5b73ff] hover:bg-[#475df5] disabled:bg-[#5b73ff]/40 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-md"
                  >
                    {clLoading ? 'Drafting Letter...' : 'Generate Cover Letter'}
                  </button>
                </div>
                {clError && (
                  <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{clError}</span>
                  </div>
                )}
              </div>

              {/* History list */}
              <div className="md:col-span-2 bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
                <h3 className="font-display text-lg font-bold">Saved Cover Letters</h3>
                <div className="space-y-3">
                  {coverLetters && coverLetters.length > 0 ? (
                    coverLetters.map((cl: any) => (
                      <div key={cl._id} className="bg-white/[0.01] border border-white/[0.04] p-4 rounded-2xl flex items-center justify-between">
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold">Cover Letter (Job: {cl.jobId})</h4>
                          <p className="text-[10px] text-white/35 font-mono">
                            Template: {cl.template} | Version: {cl.version} | Updated: {new Date(cl.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setClResult(cl)}
                            className="bg-white/5 hover:bg-white/10 text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => deleteCoverLetter({ id: cl._id })}
                            className="text-white/30 hover:text-red-400 p-1.5 rounded-lg hover:bg-white/[0.03] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-white/30 text-xs italic">No saved cover letters yet.</p>
                  )}
                </div>
              </div>

            </div>

            {/* Content Results Editor */}
            {clResult && (
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-4">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold">Generated Content Workspace</h3>
                    <span className="text-[10px] text-[#5b73ff] uppercase font-mono tracking-wider mt-1 block">
                      Template: {clResult.template}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => copyToClipboard(clResult.content)}
                      className="bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/[0.08] text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-bold transition-all"
                    >
                      <Copy className="w-4 h-4" /> {clCopySuccess ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>
                <textarea 
                  value={clResult.content}
                  onChange={(e) => setClResult({ ...clResult, content: e.target.value })}
                  rows={16}
                  className="w-full bg-white/[0.01] border border-white/[0.06] focus:border-[#5b73ff] focus:outline-none rounded-2xl p-6 text-sm text-white/90 leading-relaxed font-mono resize-y"
                />
              </div>
            )}
          </div>
        )}

        {/* 4. MOCK INTERVIEW VIEW */}
        {activeTab === 'interview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Job selection */}
              <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-6">
                <h3 className="font-display text-lg font-bold">Mock Practice Setup</h3>
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1">Target Job ID</label>
                    <input 
                      type="text" 
                      placeholder="e.g. job_123"
                      value={intJobId}
                      onChange={(e) => setIntJobId(e.target.value)}
                      className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white"
                    />
                  </div>
                  <button
                    onClick={triggerInterviewGeneration}
                    disabled={intLoading}
                    className="w-full bg-[#5b73ff] hover:bg-[#475df5] disabled:bg-[#5b73ff]/40 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-md"
                  >
                    {intLoading ? 'Generating Mock questions...' : 'Start Mock Practice'}
                  </button>
                </div>
                {intError && (
                  <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{intError}</span>
                  </div>
                )}
              </div>

              {/* History list */}
              <div className="md:col-span-2 bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
                <h3 className="font-display text-lg font-bold">Mock Session History</h3>
                <div className="space-y-3">
                  {interviewSessions && interviewSessions.length > 0 ? (
                    interviewSessions.map((session: any) => (
                      <div key={session._id} className="bg-white/[0.01] border border-white/[0.04] p-4 rounded-2xl flex items-center justify-between">
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold">Session (Job: {session.jobId})</h4>
                          <p className="text-[10px] text-white/35 font-mono">
                            Questions: {session.questions.length} | Graded Score: {session.readinessScore ?? 'Not submitted'}%
                          </p>
                        </div>
                        {session.feedback && (
                          <button
                            onClick={() => setIntFeedback(session)}
                            className="bg-white/5 hover:bg-white/10 text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold"
                          >
                            Open Graded Review
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-white/30 text-xs italic">No session history yet.</p>
                  )}
                </div>
              </div>

            </div>

            {/* Active mock interview questionnaire */}
            {intSession && (
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold">Mock Interview Active</h3>
                    <span className="text-[10px] text-white/40 font-mono mt-1 block">
                      Question {currentQuestionIndex + 1} of {intSession.questions.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-amber-500 font-mono">
                    <Clock className="w-4 h-4" /> {formatTime(timer)}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="bg-white/[0.02] border border-white/[0.04] p-5 rounded-2xl space-y-2">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                      intSession.questions[currentQuestionIndex].type === 'technical' ? 'bg-[#5b73ff]/20 text-[#5b73ff]' : 'bg-[#00c781]/20 text-[#00c781]'
                    }`}>
                      {intSession.questions[currentQuestionIndex].type} ({intSession.questions[currentQuestionIndex].difficulty})
                    </span>
                    <p className="text-sm font-semibold mt-2">{intSession.questions[currentQuestionIndex].question}</p>
                    <p className="text-xs text-white/40 italic mt-1">Hint: {intSession.questions[currentQuestionIndex].hint}</p>
                  </div>

                  <textarea
                    placeholder="Type your response here..."
                    rows={8}
                    value={answers[intSession.questions[currentQuestionIndex].id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [intSession.questions[currentQuestionIndex].id]: e.target.value })}
                    className="w-full bg-white/[0.01] border border-white/[0.06] focus:border-[#5b73ff] focus:outline-none rounded-xl p-4 text-xs text-white leading-relaxed font-mono"
                  />

                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                      disabled={currentQuestionIndex === 0}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs rounded-xl font-bold transition-all"
                    >
                      Previous
                    </button>
                    {currentQuestionIndex < intSession.questions.length - 1 ? (
                      <button
                        onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 text-xs rounded-xl font-bold transition-all"
                      >
                        Next Question
                      </button>
                    ) : (
                      <button
                        onClick={submitInterviewAnswers}
                        disabled={submittingInt}
                        className="px-5 py-2.5 bg-[#00c781] hover:bg-[#00b072] disabled:opacity-40 text-xs text-white rounded-xl font-bold transition-all"
                      >
                        {submittingInt ? 'Grading Responses...' : 'Finish & Submit'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Feedback Review results */}
            {intFeedback && (
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold">Graded Prep Feedback</h3>
                    <p className="text-xs text-white/45 mt-1">AI-grounded performance assessment scorecard.</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-white/40 block uppercase tracking-wider font-mono">Readiness Score</span>
                    <span className="font-display font-extrabold text-2xl text-[#00c781]">{intFeedback.readinessScore}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Improvement Gaps</h4>
                    <div className="flex flex-col gap-2">
                      {intFeedback.weakAreas && intFeedback.weakAreas.map((area: string, idx: number) => (
                        <div key={idx} className="bg-red-500/5 border border-red-500/10 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{area}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/50 font-display">Individual Question Grades</h4>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                      {intFeedback.feedback && intFeedback.feedback.map((f: any, idx: number) => {
                        const originalQ = intFeedback.questions.find((q: any) => q.id === f.questionId);
                        return (
                          <div key={idx} className="bg-white/[0.01] border border-white/[0.04] p-5 rounded-2xl space-y-2">
                            <div className="flex items-start justify-between gap-4">
                              <p className="text-xs font-semibold">{originalQ ? originalQ.question : `Question ${idx+1}`}</p>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono ${f.score >= 80 ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'}`}>
                                {f.score}/100
                              </span>
                            </div>
                            <p className="text-xs text-white/60 leading-relaxed mt-2">{f.comments}</p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. CAREER ANALYTICS VIEW */}
        {activeTab === 'analytics' && (
          <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#5b73ff]" /> Career Analytics
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
              <div className="bg-white/[0.02] border border-white/[0.04] p-6 rounded-2xl">
                <span className="text-[10px] text-white/40 uppercase font-mono block">Submissions</span>
                <span className="text-3xl font-extrabold mt-2 block">{analyticsData?.applications ?? 0}</span>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.04] p-6 rounded-2xl">
                <span className="text-[10px] text-white/40 uppercase font-mono block">Interviews</span>
                <span className="text-3xl font-extrabold mt-2 block">{analyticsData?.interviews ?? 0}</span>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.04] p-6 rounded-2xl">
                <span className="text-[10px] text-white/40 uppercase font-mono block">Job Offers</span>
                <span className="text-3xl font-extrabold mt-2 block">{analyticsData?.offers ?? 0}</span>
              </div>
            </div>

            <div className="border border-white/[0.05] p-6 rounded-2xl bg-white/[0.01]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Pipeline Conversion Indicators</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span>Interview rate</span>
                    <span>{analyticsData?.applications ? Math.round(((analyticsData?.interviews ?? 0) / analyticsData.applications) * 100) : 0}%</span>
                  </div>
                  <div className="h-2 w-full bg-white/[0.04] rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-[#5b73ff] rounded-full" 
                      style={{ width: `${analyticsData?.applications ? ((analyticsData?.interviews ?? 0) / analyticsData.applications) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span>Offer rate</span>
                    <span>{analyticsData?.interviews ? Math.round(((analyticsData?.offers ?? 0) / analyticsData.interviews) * 100) : 0}%</span>
                  </div>
                  <div className="h-2 w-full bg-white/[0.04] rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-[#00c781] rounded-full" 
                      style={{ width: `${analyticsData?.interviews ? ((analyticsData?.offers ?? 0) / analyticsData.interviews) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 6. OPPORTUNITY RADAR VIEW */}
        {activeTab === 'radar' && (
          <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#00c781]" /> Radar Scan Alerts
            </h3>
            
            <div className="grid grid-cols-1 gap-4">
              {opportunities && opportunities.length > 0 ? (
                opportunities.map((alert: any) => (
                  <div key={alert._id} className={`p-5 rounded-2xl border flex items-center justify-between gap-6 transition-all ${
                    alert.seen ? 'bg-white/[0.01] border-white/[0.04]' : 'bg-[#00c781]/5 border-[#00c781]/20'
                  }`}>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-[#00c781]/20 text-[#00c781] text-[9px] px-2 py-0.5 rounded font-mono uppercase font-bold">
                          +{alert.scoreIncrease}% Match Boost
                        </span>
                        <span className="text-[10px] text-white/35 font-mono">{new Date(alert.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-xs text-white/70">{alert.reason}</p>
                      <div className="flex gap-1.5 flex-wrap">
                        {alert.newSkillsUnlocked.map((s: any, idx: number) => (
                          <span key={idx} className="bg-white/5 border border-white/[0.08] text-[9px] px-2 py-0.5 rounded font-mono text-white/50">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                      {!alert.seen && (
                        <button
                          onClick={() => markOpportunitySeen({ id: alert._id })}
                          className="bg-[#00c781] hover:bg-[#00b072] text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold"
                        >
                          Mark Seen
                        </button>
                      )}
                      <button
                        onClick={() => dismissOpportunity({ id: alert._id })}
                        className="text-white/30 hover:text-red-400 p-1.5 rounded-lg hover:bg-white/[0.03] transition-colors"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-white/30 text-xs italic text-center py-10">All opportunity radar alerts dismisses. No matches flagged currently.</p>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
