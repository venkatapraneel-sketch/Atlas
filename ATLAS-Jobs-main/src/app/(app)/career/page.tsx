'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth, useUser } from '@/components/auth/custom-auth'
import { useQuery, useMutation, api } from '@/lib/convex-supabase-mock'
import { 
  Sparkles, FileText, Layers, Activity, TrendingUp, Compass, 
  Trash2, Play, CheckCircle2, AlertCircle, XCircle, Plus, 
  Award, Info, ExternalLink, Clock, ArrowRight, Check, X, Edit2, 
  Download, Copy, ChevronDown, ChevronUp, Mail, Send, Zap
} from 'lucide-react'
import { fetchWithAuth } from '@/lib/api/client'
import { MatchScoreRing } from '@/components/jobs/FitAnalysisModal'

// ─── ATS Circular Score Gauge ────────────────────────────────────────────────
function ATSScoreGauge({ score }: { score: number }) {
  const [animScore, setAnimScore] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setAnimScore(score), 200)
    return () => clearTimeout(t)
  }, [score])

  const size = 160
  const strokeWidth = 10
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (animScore / 100) * circumference

  let stroke = '#00c781'
  let glow = 'rgba(0,199,129,0.5)'
  let label = 'Excellent'
  let labelColor = '#00c781'
  if (score < 50) { stroke = '#ff4545'; glow = 'rgba(255,69,69,0.5)'; label = 'Low'; labelColor = '#ff4545' }
  else if (score < 70) { stroke = '#f59e0b'; glow = 'rgba(245,158,11,0.5)'; label = 'Fair'; labelColor = '#f59e0b' }
  else if (score < 85) { stroke = '#5b73ff'; glow = 'rgba(91,115,255,0.5)'; label = 'Good'; labelColor = '#5b73ff' }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background track */}
          <circle cx={size/2} cy={size/2} r={radius} fill="transparent"
            stroke="rgba(255,255,255,0.04)" strokeWidth={strokeWidth} />
          {/* Glow layer */}
          <circle cx={size/2} cy={size/2} r={radius} fill="transparent"
            stroke={stroke} strokeWidth={strokeWidth + 4}
            strokeDasharray={circumference} strokeDashoffset={offset}
            strokeLinecap="round" opacity={0.15}
            style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.5s' }}
          />
          {/* Main progress arc */}
          <circle cx={size/2} cy={size/2} r={radius} fill="transparent"
            stroke={stroke} strokeWidth={strokeWidth}
            strokeDasharray={circumference} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 1.2s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.5s',
              filter: `drop-shadow(0 0 8px ${glow})`
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono font-extrabold text-3xl text-white leading-none">{score}%</span>
          <span className="text-[10px] font-mono uppercase tracking-wider mt-1" style={{ color: labelColor }}>
            {label}
          </span>
        </div>
      </div>
      <div className="text-center space-y-1">
        <p className="text-xs font-bold text-white/70">ATS Compatibility Score</p>
        <p className="text-[10px] text-white/35 leading-relaxed max-w-[160px]">
          Measures keyword density alignment with the target job requirements.
        </p>
      </div>
    </div>
  )
}

// ─── Keyword Badge ────────────────────────────────────────────────────────────
function KeywordBadge({ keyword, present, priority }: { keyword: string; present: boolean; priority?: string }) {
  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-all duration-200 hover:scale-105 ${
      present 
        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
        : 'bg-red-500/10 border-red-500/20 text-red-400'
    }`}>
      {present 
        ? <CheckCircle2 className="w-3 h-3 shrink-0" /> 
        : <AlertCircle className="w-3 h-3 shrink-0" />
      }
      <span>{keyword}</span>
      {priority && (
        <span className={`text-[9px] px-1 py-0.5 rounded font-bold uppercase ml-1 ${
          priority === 'critical' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'
        }`}>{priority}</span>
      )}
    </div>
  )
}

// ─── Accordion Suggestion Card ────────────────────────────────────────────────
function SuggestionCard({ item, index }: { item: any; index: number }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const copy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={`border rounded-2xl overflow-hidden transition-all duration-300 ${
      open ? 'border-[#5b73ff]/30 bg-[#5b73ff]/5' : 'border-white/[0.05] bg-white/[0.01]'
    }`}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span className="w-6 h-6 rounded-lg bg-[#5b73ff]/20 text-[#5b73ff] text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-white/80 truncate">{item.reason}</p>
          <p className="text-[10px] text-emerald-400 font-mono mt-0.5">Impact: {item.expectedImpact}</p>
        </div>
        <div className="shrink-0 text-white/30">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-white/[0.04] pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-red-500/5 border border-red-500/10 p-3 rounded-xl space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                <span className="text-[9px] text-red-400 font-mono uppercase font-bold tracking-wider">Before</span>
              </div>
              <p className="text-xs text-white/55 leading-relaxed line-through decoration-red-400/50">
                {item.original || item.originalText}
              </p>
            </div>
            <div className="bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="text-[9px] text-emerald-400 font-mono uppercase font-bold tracking-wider">After</span>
                </div>
                <button
                  onClick={() => copy(item.suggested || item.suggestedText || '')}
                  className="text-[9px] text-white/40 hover:text-white flex items-center gap-1 transition-colors px-2 py-0.5 rounded hover:bg-white/[0.04]"
                >
                  <Copy className="w-3 h-3" />
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="text-xs text-white leading-relaxed font-medium">
                {item.suggested || item.suggestedText}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main Page Component ──────────────────────────────────────────────────────
export default function CareerPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] text-white/50 font-mono text-sm">
        <div className="flex items-center gap-3">
          <svg className="animate-spin h-5 w-5 text-[#5b73ff]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4 animate-pulse" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Loading Career Copilot...
        </div>
      </div>
    }>
      <CareerPageContent />
    </Suspense>
  )
}

function CareerPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTabParam = searchParams.get('tab') || 'dashboard'
  
  const [activeTab, setActiveTab] = useState(activeTabParam)
  const clerkUser = useUser()
  const user = clerkUser.user || {
    id: "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY",
    fullName: "Navatej Y",
    primaryEmailAddress: { emailAddress: "tejrocks.925@gmail.com" }
  }
  const auth = useAuth()
  const getToken = auth.getToken
  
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

  // ── 1. Resume Optimization States ──────────────────────────────────────────
  const [selectedJobId, setSelectedJobId] = useState('')
  const [optLoading, setOptLoading] = useState(false)
  const [optResult, setOptResult] = useState<any>(null)
  const [optError, setOptError] = useState('')
  
  // ── 2. Cover Letter States ──────────────────────────────────────────────────
  const [clJobId, setClJobId] = useState('')
  const [clTemplate, setClTemplate] = useState('professional')
  const [clLoading, setClLoading] = useState(false)
  const [clResult, setClResult] = useState<any>(null)
  const [clError, setClError] = useState('')
  const [clCopySuccess, setClCopySuccess] = useState(false)

  // ── 3. Mock Interview States ────────────────────────────────────────────────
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

  // ── 4. Follow-Up Email States ───────────────────────────────────────────────
  const [fuJobId, setFuJobId] = useState('')
  const [fuStage, setFuStage] = useState('post_apply')
  const [fuLoading, setFuLoading] = useState(false)
  const [fuResult, setFuResult] = useState<any>(null)
  const [fuError, setFuError] = useState('')
  const [fuCopySuccess, setFuCopySuccess] = useState(false)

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
    setOptResult(null)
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

  // Call API for follow-up email
  const triggerFollowUpGeneration = async () => {
    if (!fuJobId) {
      setFuError('Please enter a target job ID.')
      return
    }
    setFuLoading(true)
    setFuError('')
    setFuResult(null)
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/career/follow-up/generate', token, {
        method: 'POST',
        body: JSON.stringify({ jobId: fuJobId, stage: fuStage })
      })
      setFuResult(data)
    } catch (err: any) {
      setFuError(err.message || 'Failed to generate follow-up email.')
    } finally {
      setFuLoading(false)
    }
  }

  const copyToClipboard = (text: string, setter: (v: boolean) => void) => {
    navigator.clipboard.writeText(text)
    setter(true)
    setTimeout(() => setter(false), 2000)
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  const TABS = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'resume', label: 'ATS Optimizer' },
    { id: 'cover-letter', label: 'Cover Letter' },
    { id: 'interview', label: 'Interview Prep' },
    { id: 'follow-up', label: 'Follow-Up Email' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'radar', label: 'Radar' },
  ]

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0a0a0a] text-neutral-900 dark:text-white space-y-8 p-4 sm:p-8">
      
      {/* ── Header ── */}
      <div className="relative p-6 sm:p-8 rounded-2xl bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl shadow-sm dark:shadow-2xl overflow-hidden transition-all duration-300">
        <div className="absolute -right-20 -top-20 w-96 h-96 bg-[#5b73ff]/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-96 h-96 bg-[#00c781]/8 rounded-full blur-[120px] pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5b73ff] to-[#00c781] flex items-center justify-center shadow-md shadow-[#5b73ff]/20">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                ATLAS Career Copilot
              </h1>
            </div>
            <p className="text-neutral-500 dark:text-white/45 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Resume optimization · Cover letters · Mock interviews · Follow-up emails · Real-time career insights
            </p>
          </div>

          {/* Smooth Pill Tab Navigation */}
          <div className="flex gap-1.5 flex-wrap">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                  activeTab === tab.id 
                    ? 'bg-[#5b73ff] text-white shadow-md shadow-[#5b73ff]/25 scale-[1.02]'
                    : 'bg-neutral-100 dark:bg-white/[0.04] border border-neutral-200/60 dark:border-white/[0.06] text-neutral-600 dark:text-white/60 hover:bg-neutral-200/60 dark:hover:bg-white/[0.08] hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── 1. DASHBOARD ── */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Score Rings Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Career Health', score: careerProfile?.careerHealth ?? 75, icon: <Activity className="w-4 h-4" />, desc: 'Aggregated job market readiness' },
              { label: 'ATS Quality', score: careerProfile?.atsScore ?? 80, icon: <FileText className="w-4 h-4" />, desc: 'ATS parse compliance estimate' },
              { label: 'Interview Ready', score: careerProfile?.interviewReadiness ?? 70, icon: <Sparkles className="w-4 h-4" />, desc: 'Score from graded mock sessions' },
              { label: 'Profile Complete', score: careerProfile?.profileCompleteness ?? 85, icon: <Layers className="w-4 h-4" />, desc: 'Experience, projects & skills' },
            ].map((item, i) => (
              <div key={i} className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-5 flex flex-col items-center text-center group hover:border-neutral-300 dark:hover:border-white/15 transition-all duration-300 hover:-translate-y-0.5 shadow-sm dark:shadow-xl">
                <div className="text-neutral-400 dark:text-white/30 mb-3 group-hover:text-[#5b73ff] transition-colors">{item.icon}</div>
                <span className="text-neutral-500 dark:text-white/45 text-[10px] font-mono font-medium uppercase tracking-wider mb-3">{item.label}</span>
                <MatchScoreRing score={item.score} />
                <h3 className="font-display font-extrabold text-xl mt-3 text-neutral-900 dark:text-white">{item.score}%</h3>
                <p className="text-neutral-400 dark:text-white/35 text-[10px] mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Recommendations + Radar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-6 space-y-4 shadow-sm dark:shadow-xl">
              <h3 className="font-display text-base font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
                <Award className="w-4 h-4 text-[#5b73ff]" /> Priority Recommendations
              </h3>
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1 scrollbar-thin">
                {recommendations && recommendations.length > 0 ? (
                  recommendations.map((rec: any) => (
                    <div key={rec._id} className="bg-neutral-50/50 dark:bg-white/[0.02] border border-neutral-200/60 dark:border-white/[0.04] p-4 rounded-xl space-y-2 hover:border-neutral-300 dark:hover:border-white/10 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold ${
                          rec.priority === 'high' ? 'bg-red-500/15 text-red-500 dark:text-red-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}>{rec.priority} Priority</span>
                        <span className="text-neutral-400 dark:text-white/30 text-[10px] uppercase font-mono">{rec.recommendationType}</span>
                      </div>
                      <p className="text-xs text-neutral-700 dark:text-white/70">{rec.reason}</p>
                      <div className="flex items-center justify-between text-[10px] text-neutral-400 dark:text-white/40 border-t border-neutral-200/40 dark:border-white/[0.04] pt-2 mt-1">
                        <span>Confidence: {Math.round(rec.confidence * 100)}%</span>
                        <span>Impact: {rec.expectedImpact}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-neutral-400 dark:text-white/30 text-xs italic">No recommendations yet. Run a match to generate copilot suggestions.</p>
                )}
              </div>
            </div>

            <div className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-6 space-y-4 shadow-sm dark:shadow-xl">
              <h3 className="font-display text-base font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
                <Compass className="w-4 h-4 text-[#00c781]" /> Opportunity Radar
              </h3>
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {opportunities && opportunities.filter((o: any) => !o.dismissed).length > 0 ? (
                  opportunities.filter((o: any) => !o.dismissed).map((alert: any) => (
                    <div key={alert._id} className="bg-neutral-50/50 dark:bg-white/[0.02] border border-neutral-200/60 dark:border-white/[0.04] p-4 rounded-xl flex items-start justify-between gap-4 hover:border-[#00c781]/30 transition-colors">
                      <div className="space-y-2">
                        <p className="text-xs text-neutral-700 dark:text-white/70 leading-relaxed">{alert.reason}</p>
                        <div className="flex flex-wrap gap-1">
                          {alert.newSkillsUnlocked.map((s: any, idx: number) => (
                            <span key={idx} className="bg-[#00c781]/15 text-[#00c781] text-[10px] px-2 py-0.5 rounded-full font-mono font-medium">
                              + {s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button 
                        onClick={() => dismissOpportunity({ id: alert._id })}
                        className="text-neutral-400 dark:text-white/30 hover:text-red-500 p-1 hover:bg-neutral-200/50 dark:hover:bg-white/[0.06] rounded-lg transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-neutral-400 dark:text-white/30 text-xs italic">All alerts cleared. Radar is actively scanning for new matches.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. ATS OPTIMIZER ── */}
      {activeTab === 'resume' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Smooth Wizard steps header */}
          <div className="flex items-center gap-2 justify-center flex-wrap">
            {['Select Job Target', 'Run ATS Analysis', 'Review & Apply'].map((step, i, arr) => (
              <div key={i} className="flex items-center gap-2">
                <div className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-all ${
                  i === 0 
                    ? 'bg-[#5b73ff]/10 border-[#5b73ff]/30 text-[#5b73ff]' 
                    : 'bg-neutral-100/50 dark:bg-white/[0.02] border-neutral-200/60 dark:border-white/[0.06] text-neutral-400 dark:text-white/40'
                }`}>
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    i === 0 ? 'bg-[#5b73ff] text-white' : 'bg-neutral-200 dark:bg-white/10 text-neutral-500 dark:text-white/40'
                  }`}>{i + 1}</span>
                  {step}
                </div>
                {i < arr.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-neutral-300 dark:text-white/20" />}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left: Input panel */}
            <div className="md:col-span-1 space-y-4">
              <div className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-6 space-y-5 shadow-sm dark:shadow-xl">
                <h3 className="font-display text-base font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
                  <Zap className="w-4 h-4 text-[#5b73ff]" /> Optimize Resume
                </h3>
                <p className="text-xs text-neutral-500 dark:text-white/45 leading-relaxed">
                  Select a target job ID to estimate ATS compatibility, check keyword gaps, and generate rephrase suggestions.
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 dark:text-white/40 block mb-1.5">Target Job ID</label>
                    <input 
                      type="text" 
                      placeholder="Paste job_id here…"
                      value={selectedJobId}
                      onChange={(e) => setSelectedJobId(e.target.value)}
                      className="w-full bg-neutral-50 dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/[0.08] focus:border-[#5b73ff] focus:outline-none focus:ring-1 focus:ring-[#5b73ff]/30 rounded-xl px-4 py-2.5 text-xs text-neutral-900 dark:text-white transition-all placeholder-neutral-400 dark:placeholder-white/25"
                    />
                  </div>
                  <button
                    onClick={triggerResumeOptimization}
                    disabled={optLoading}
                    className="w-full relative overflow-hidden bg-[#5b73ff] hover:bg-[#4b63ef] disabled:opacity-50 text-white py-3 rounded-xl text-xs font-semibold transition-all shadow-md shadow-[#5b73ff]/20 active:scale-[0.98] group cursor-pointer"
                  >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                      {optLoading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Analyzing Resume…
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Run ATS Analysis
                        </>
                      )}
                    </span>
                  </button>
                </div>
                {optError && (
                  <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-500 dark:text-red-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{optError}</span>
                  </div>
                )}
              </div>

              {/* ATS Score Gauge — shown after results */}
              {optResult && (
                <div className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-6 flex flex-col items-center shadow-sm dark:shadow-xl">
                  <ATSScoreGauge score={optResult.atsScoreEstimate ?? 0} />
                </div>
              )}
            </div>

            {/* Right: Results */}
            <div className="md:col-span-2 space-y-6">
              {/* Resume Versions History */}
              <div className="bg-white/[0.03] dark:bg-[#0c0c0e]/70 border border-neutral-200/60 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl p-6 space-y-4 shadow-sm dark:shadow-xl">
                <h3 className="font-display text-base font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
                  <Layers className="w-4 h-4 text-neutral-400 dark:text-white/40" /> Version History
                </h3>
                <div className="space-y-3">
                  {resumeVersions && resumeVersions.length > 0 ? (
                    resumeVersions.map((version: any) => (
                      <div key={version._id} className={`p-4 rounded-xl border flex items-center justify-between transition-all duration-200 ${
                        version.isActive 
                          ? 'bg-[#5b73ff]/10 border-[#5b73ff]/30' 
                          : 'bg-neutral-50/50 dark:bg-white/[0.01] border-neutral-200/60 dark:border-white/[0.04] hover:border-neutral-300 dark:hover:border-white/10'
                      }`}>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-neutral-900 dark:text-white">{version.versionName}</h4>
                            {version.isActive && (
                              <span className="bg-[#5b73ff]/20 text-[#5b73ff] text-[9px] px-2 py-0.5 rounded-full font-mono uppercase font-bold">Active</span>
                            )}
                          </div>
                          <p className="text-[10px] text-neutral-400 dark:text-white/35 font-mono">
                            From: {version.createdFrom} | Target: {version.targetCompany ?? 'Global'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {!version.isActive && (
                            <button
                              onClick={() => setActiveVersion({ clerkId, versionId: version._id })}
                              className="bg-neutral-200/60 dark:bg-white/5 hover:bg-neutral-300 dark:hover:bg-white/10 text-neutral-800 dark:text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold cursor-pointer"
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
                    <p className="text-white/30 text-xs italic">No resume versions saved yet. Run an optimization to create the first version snapshot.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Full-width results section */}
          {optResult && (
            <div className="space-y-6 animate-fadeIn">
              {/* Keyword Analysis Grid */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold">Keyword Analysis</h3>
                    <p className="text-xs text-white/40 mt-1">Presence of required job keywords detected in your resume.</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-white/40">
                    <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Present</div>
                    <div className="flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5 text-red-400" /> Missing</div>
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40 mb-3">
                    Missing Critical Keywords ({optResult.missingSkills?.length ?? 0})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {optResult.missingSkills && optResult.missingSkills.length > 0 ? (
                      optResult.missingSkills.map((skill: string, idx: number) => (
                        <KeywordBadge key={idx} keyword={skill} present={false} priority={idx < 3 ? 'critical' : 'high'} />
                      ))
                    ) : (
                      <p className="text-white/30 text-xs italic">No critical missing keywords detected — excellent coverage!</p>
                    )}
                  </div>
                </div>

                <div className="border-t border-white/[0.04] pt-6">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40 mb-3">
                    Keyword Density Analysis
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {optResult.keywordDensityAnalysis && Object.entries(optResult.keywordDensityAnalysis).map(([key, val]: any, idx) => (
                      <KeywordBadge key={idx} keyword={key} present={val > 0} />
                    ))}
                  </div>
                </div>
              </div>

              {/* Suggested Improvements Accordion */}
              <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-5">
                <div>
                  <h3 className="font-display text-xl font-bold">Suggested Improvements</h3>
                  <p className="text-xs text-white/40 mt-1">AI-grounded bullet rephrases derived from your actual resume content. Click to expand each suggestion.</p>
                </div>

                {/* Quantification tips */}
                {optResult.quantificationSuggestions && optResult.quantificationSuggestions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-400/70">Quick Wins</h4>
                    {optResult.quantificationSuggestions.map((tip: string, idx: number) => (
                      <div key={idx} className="flex items-start gap-2.5 p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl">
                        <Zap className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                        <p className="text-xs text-amber-300/80">{tip}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bullet rewrite accordion */}
                {optResult.bulletSuggestions && optResult.bulletSuggestions.length > 0 ? (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                      Bullet Rewrites ({optResult.bulletSuggestions.length})
                    </h4>
                    {optResult.bulletSuggestions.map((item: any, idx: number) => (
                      <SuggestionCard key={idx} item={item} index={idx} />
                    ))}
                  </div>
                ) : (
                  <p className="text-white/30 text-xs italic">No specific bullet rewrites generated. Add project entries with descriptions to enable bullet optimization.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 3. COVER LETTERS ── */}
      {activeTab === 'cover-letter' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Input */}
            <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-5">
              <h3 className="font-display text-lg font-bold">Draft Cover Letter</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1.5">Target Job ID</label>
                  <input 
                    type="text" 
                    placeholder="e.g. job_123"
                    value={clJobId}
                    onChange={(e) => setClJobId(e.target.value)}
                    className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white transition-all placeholder-white/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1.5">Template Style</label>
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
                  className="w-full bg-gradient-to-r from-[#5b73ff] to-[#475df5] hover:from-[#475df5] hover:to-[#3a4de0] disabled:opacity-50 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-lg shadow-[#5b73ff]/20 flex items-center justify-center gap-2 hover:-translate-y-0.5"
                >
                  {clLoading ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Drafting…</> : <><FileText className="w-3.5 h-3.5" />Generate Cover Letter</>}
                </button>
              </div>
              {clError && (
                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{clError}</span>
                </div>
              )}
            </div>

            {/* Saved letters */}
            <div className="md:col-span-2 bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">Saved Cover Letters</h3>
              <div className="space-y-3">
                {coverLetters && coverLetters.length > 0 ? (
                  coverLetters.map((cl: any) => (
                    <div key={cl._id} className="bg-white/[0.01] border border-white/[0.04] p-4 rounded-2xl flex items-center justify-between hover:border-white/[0.07] transition-colors">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold">Cover Letter (Job: {cl.jobId})</h4>
                        <p className="text-[10px] text-white/35 font-mono">
                          Template: {cl.template} | Version: {cl.version} | {new Date(cl.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setClResult(cl)} className="bg-white/5 hover:bg-white/10 text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold">Open</button>
                        <button onClick={() => deleteCoverLetter({ id: cl._id })} className="text-white/30 hover:text-red-400 p-1.5 rounded-lg hover:bg-white/[0.03] transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-white/30 text-xs italic">No saved cover letters yet. Generate your first one using the panel on the left.</p>
                )}
              </div>
            </div>
          </div>

          {clResult && (
            <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold">Generated Letter Workspace</h3>
                  <span className="text-[10px] text-[#5b73ff] uppercase font-mono tracking-wider mt-1 block">Template: {clResult.template}</span>
                </div>
                <button
                  onClick={() => copyToClipboard(clResult.content, setClCopySuccess)}
                  className="bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/[0.08] text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-bold transition-all hover:-translate-y-0.5"
                >
                  <Copy className="w-4 h-4" /> {clCopySuccess ? 'Copied!' : 'Copy All'}
                </button>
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

      {/* ── 4. INTERVIEW PREP ── */}
      {activeTab === 'interview' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-5">
              <h3 className="font-display text-lg font-bold">Mock Practice Setup</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1.5">Target Job ID</label>
                  <input 
                    type="text" 
                    placeholder="e.g. job_123"
                    value={intJobId}
                    onChange={(e) => setIntJobId(e.target.value)}
                    className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl px-4 py-2.5 text-xs text-white transition-all placeholder-white/20"
                  />
                </div>
                <button
                  onClick={triggerInterviewGeneration}
                  disabled={intLoading}
                  className="w-full bg-gradient-to-r from-[#5b73ff] to-[#475df5] disabled:opacity-50 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-lg shadow-[#5b73ff]/20 flex items-center justify-center gap-2 hover:-translate-y-0.5"
                >
                  {intLoading ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Generating Questions…</> : <><Play className="w-3.5 h-3.5" />Start Mock Practice</>}
                </button>
              </div>
              {intError && (
                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{intError}</span>
                </div>
              )}
            </div>

            <div className="md:col-span-2 bg-[#0f0f0f]/60 border border-white/[0.05] rounded-3xl p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">Session History</h3>
              <div className="space-y-3">
                {interviewSessions && interviewSessions.length > 0 ? (
                  interviewSessions.map((session: any) => (
                    <div key={session._id} className="bg-white/[0.01] border border-white/[0.04] p-4 rounded-2xl flex items-center justify-between hover:border-white/[0.07] transition-colors">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold">Session (Job: {session.jobId})</h4>
                        <p className="text-[10px] text-white/35 font-mono">
                          Questions: {session.questions.length} | Score: {session.readinessScore ?? 'Pending'}%
                        </p>
                      </div>
                      {session.feedback && (
                        <button
                          onClick={() => setIntFeedback(session)}
                          className="bg-white/5 hover:bg-white/10 text-white text-[10px] px-3 py-1.5 rounded-lg transition-colors font-bold"
                        >
                          Open Review
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-white/30 text-xs italic">No session history yet. Start a mock practice to build interview readiness.</p>
                )}
              </div>
            </div>
          </div>

          {/* Active session */}
          {intSession && (
            <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold">Mock Interview — Live Session</h3>
                  <span className="text-[10px] text-white/40 font-mono mt-1 block">
                    Question {currentQuestionIndex + 1} of {intSession.questions.length}
                  </span>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span className="text-sm text-amber-400 font-mono font-bold">{formatTime(timer)}</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-[#5b73ff] to-[#00c781] rounded-full transition-all duration-500"
                  style={{ width: `${((currentQuestionIndex + 1) / intSession.questions.length) * 100}%` }}
                />
              </div>

              <div className="space-y-4">
                <div className="bg-white/[0.02] border border-white/[0.04] p-5 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                      intSession.questions[currentQuestionIndex].type === 'technical' ? 'bg-[#5b73ff]/20 text-[#5b73ff]' : 'bg-[#00c781]/20 text-[#00c781]'
                    }`}>
                      {intSession.questions[currentQuestionIndex].type}
                    </span>
                    <span className="text-[9px] text-white/30 font-mono uppercase">
                      {intSession.questions[currentQuestionIndex].difficulty}
                    </span>
                  </div>
                  <p className="text-sm font-semibold leading-relaxed">{intSession.questions[currentQuestionIndex].question}</p>
                  <p className="text-xs text-white/35 italic">Hint: {intSession.questions[currentQuestionIndex].hint}</p>
                </div>

                <textarea
                  placeholder="Type your response here… (Use STAR format: Situation → Task → Action → Result)"
                  rows={8}
                  value={answers[intSession.questions[currentQuestionIndex].id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [intSession.questions[currentQuestionIndex].id]: e.target.value })}
                  className="w-full bg-white/[0.01] border border-white/[0.06] focus:border-[#5b73ff] focus:outline-none rounded-xl p-4 text-xs text-white leading-relaxed font-mono resize-none"
                />

                <div className="flex justify-between items-center">
                  <button
                    onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                    disabled={currentQuestionIndex === 0}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 disabled:opacity-30 text-xs rounded-xl font-bold transition-all"
                  >
                    Previous
                  </button>
                  {currentQuestionIndex < intSession.questions.length - 1 ? (
                    <button
                      onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                      className="px-4 py-2 bg-white/8 hover:bg-white/12 text-xs rounded-xl font-bold transition-all flex items-center gap-1.5"
                    >
                      Next Question <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={submitInterviewAnswers}
                      disabled={submittingInt}
                      className="px-5 py-2.5 bg-[#00c781] hover:bg-[#00b072] disabled:opacity-40 text-xs text-white rounded-xl font-bold transition-all flex items-center gap-2 hover:-translate-y-0.5"
                    >
                      {submittingInt ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Grading…</> : <><CheckCircle2 className="w-3.5 h-3.5" />Submit & Grade</>}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Feedback results */}
          {intFeedback && (
            <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold">Performance Report</h3>
                  <p className="text-xs text-white/45 mt-1">AI-grounded assessment based solely on your submitted answers.</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-white/40 block uppercase tracking-wider font-mono">Interview Readiness</span>
                  <span className={`font-display font-extrabold text-3xl ${intFeedback.readinessScore >= 80 ? 'text-emerald-400' : intFeedback.readinessScore >= 60 ? 'text-amber-400' : 'text-red-400'}`}>
                    {intFeedback.readinessScore}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Improvement Areas</h4>
                  {intFeedback.weakAreas?.map((area: string, idx: number) => (
                    <div key={idx} className="bg-red-500/5 border border-red-500/10 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{area}</span>
                    </div>
                  ))}
                </div>

                <div className="md:col-span-2 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Question-by-Question Grades</h4>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                    {intFeedback.feedback?.map((f: any, idx: number) => {
                      const originalQ = intFeedback.questions?.find((q: any) => q.id === f.questionId)
                      return (
                        <div key={idx} className="bg-white/[0.01] border border-white/[0.04] p-5 rounded-2xl space-y-2 hover:border-white/[0.07] transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <p className="text-xs font-semibold">{originalQ ? originalQ.question : `Question ${idx + 1}`}</p>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono shrink-0 ${f.score >= 80 ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'}`}>
                              {f.score}/100
                            </span>
                          </div>
                          <p className="text-xs text-white/60 leading-relaxed">{f.comments}</p>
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

      {/* ── 5. FOLLOW-UP EMAIL ── */}
      {activeTab === 'follow-up' && (
        <div className="space-y-8 animate-fadeIn">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Input panel */}
            <div className="md:col-span-1 bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-6 space-y-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00c781]/20 to-[#5b73ff]/20 border border-[#00c781]/20 flex items-center justify-center">
                    <Mail className="w-3.5 h-3.5 text-[#00c781]" />
                  </div>
                  <h3 className="font-display text-lg font-bold">Follow-Up Generator</h3>
                </div>
                <p className="text-xs text-white/40 leading-relaxed">
                  Generate a grounded, professional follow-up email derived from your actual profile and the target job details.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1.5">Target Job ID</label>
                  <input 
                    type="text" 
                    placeholder="Paste job_id here…"
                    value={fuJobId}
                    onChange={(e) => setFuJobId(e.target.value)}
                    className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#00c781] focus:outline-none focus:ring-1 focus:ring-[#00c781]/30 rounded-xl px-4 py-2.5 text-xs text-white transition-all placeholder-white/20"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1.5">Application Stage</label>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { value: 'post_apply', label: 'Post-Application', desc: 'Following up after submitting your application' },
                      { value: 'post_interview', label: 'Post-Interview', desc: 'Thanking the team after an interview round' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setFuStage(opt.value)}
                        className={`p-3 rounded-xl border text-left transition-all duration-200 ${
                          fuStage === opt.value 
                            ? 'bg-[#00c781]/10 border-[#00c781]/30 text-white' 
                            : 'bg-white/[0.01] border-white/[0.06] text-white/50 hover:border-white/10 hover:text-white/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <div className={`w-1.5 h-1.5 rounded-full transition-colors ${fuStage === opt.value ? 'bg-[#00c781]' : 'bg-white/20'}`} />
                          <span className="text-xs font-bold">{opt.label}</span>
                        </div>
                        <p className="text-[10px] leading-relaxed opacity-60 pl-3.5">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={triggerFollowUpGeneration}
                  disabled={fuLoading}
                  className="w-full bg-gradient-to-r from-[#00c781] to-[#00b072] hover:from-[#00b072] hover:to-[#009f63] disabled:opacity-50 text-white py-3 rounded-xl text-xs font-bold transition-all shadow-lg shadow-[#00c781]/20 flex items-center justify-center gap-2 hover:-translate-y-0.5 active:translate-y-0"
                >
                  {fuLoading 
                    ? <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Composing Email…</>
                    : <><Send className="w-3.5 h-3.5" />Generate Email</>
                  }
                </button>
              </div>

              {fuError && (
                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{fuError}</span>
                </div>
              )}

              {/* Info card */}
              <div className="bg-[#00c781]/5 border border-[#00c781]/10 p-4 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#00c781] uppercase tracking-wider">
                  <Info className="w-3 h-3" /> Grounding Policy
                </div>
                <p className="text-[10px] text-white/40 leading-relaxed">
                  Generated emails reference only real skills and projects from your verified profile. No achievements or credentials are fabricated.
                </p>
              </div>
            </div>

            {/* Results panel */}
            <div className="md:col-span-2">
              {fuResult ? (
                <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-5 animate-fadeIn h-full">
                  <div className="flex items-start justify-between border-b border-white/[0.06] pb-5">
                    <div>
                      <h3 className="font-display text-lg font-bold">Generated Follow-Up Email</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold uppercase border ${
                          fuStage === 'post_interview' 
                            ? 'bg-[#5b73ff]/15 border-[#5b73ff]/25 text-[#5b73ff]'
                            : 'bg-[#00c781]/15 border-[#00c781]/25 text-[#00c781]'
                        }`}>
                          {fuStage === 'post_interview' ? 'Post-Interview' : 'Post-Application'}
                        </span>
                        <span className="text-[10px] text-white/30 font-mono">Grounded · No hallucinations</span>
                      </div>
                    </div>
                    <button
                      onClick={() => copyToClipboard(`Subject: ${fuResult.subject}\n\n${fuResult.content}`, setFuCopySuccess)}
                      className="bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/[0.08] text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-bold transition-all hover:-translate-y-0.5 shrink-0"
                    >
                      <Copy className="w-4 h-4" /> {fuCopySuccess ? 'Copied!' : 'Copy Email'}
                    </button>
                  </div>

                  {/* Subject line */}
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-wider text-white/40 font-mono">Subject Line</label>
                    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3">
                      <p className="text-sm font-semibold text-white">{fuResult.subject}</p>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-wider text-white/40 font-mono">Email Body</label>
                    <textarea
                      value={fuResult.content}
                      onChange={(e) => setFuResult({ ...fuResult, content: e.target.value })}
                      rows={16}
                      className="w-full bg-white/[0.01] border border-white/[0.06] focus:border-[#00c781] focus:outline-none rounded-2xl p-5 text-sm text-white/90 leading-relaxed font-mono resize-y"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-white/30 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Email generated from your verified profile. Edit freely before sending.
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[400px] bg-[#0f0f0f]/40 border border-white/[0.04] rounded-3xl flex flex-col items-center justify-center text-center gap-4 p-8">
                  <div className="w-16 h-16 rounded-2xl bg-[#00c781]/10 border border-[#00c781]/15 flex items-center justify-center">
                    <Mail className="w-7 h-7 text-[#00c781]/60" />
                  </div>
                  <div>
                    <h4 className="font-display text-lg font-bold text-white/50">Ready to Draft</h4>
                    <p className="text-sm text-white/25 mt-1 max-w-xs leading-relaxed">
                      Enter a job ID and select your application stage, then click Generate Email to get a personalized follow-up.
                    </p>
                  </div>
                  <div className="flex gap-3 mt-2">
                    {[
                      { icon: '📬', text: 'Post-Application follow-up' },
                      { icon: '🤝', text: 'Post-Interview thank you' },
                    ].map((item, i) => (
                      <div key={i} className="text-left bg-white/[0.02] border border-white/[0.04] p-3 rounded-xl">
                        <span className="text-lg block mb-1">{item.icon}</span>
                        <span className="text-[10px] text-white/35 font-mono">{item.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── 6. CAREER ANALYTICS ── */}
      {activeTab === 'analytics' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#5b73ff]" /> Career Analytics
            </h3>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Applications', value: analyticsData?.applications ?? 0, color: '#5b73ff' },
                { label: 'Responses', value: analyticsData?.responses ?? 0, color: '#00c781' },
                { label: 'Interviews', value: analyticsData?.interviews ?? 0, color: '#f59e0b' },
                { label: 'Offers', value: analyticsData?.offers ?? 0, color: '#10b981' },
              ].map((item, i) => (
                <div key={i} className="bg-white/[0.02] border border-white/[0.04] p-6 rounded-2xl text-center hover:border-white/[0.07] transition-colors group">
                  <span className="text-[10px] text-white/40 uppercase font-mono block">{item.label}</span>
                  <span className="text-4xl font-extrabold mt-2 block transition-colors" style={{ color: item.value > 0 ? item.color : 'rgba(255,255,255,0.3)' }}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="border border-white/[0.05] p-6 rounded-2xl bg-white/[0.01] space-y-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">Pipeline Conversion Rates</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { label: 'Interview Rate', numerator: analyticsData?.interviews ?? 0, denominator: analyticsData?.applications ?? 0, color: '#5b73ff' },
                  { label: 'Offer Rate', numerator: analyticsData?.offers ?? 0, denominator: analyticsData?.interviews ?? 0, color: '#00c781' },
                ].map((item, i) => {
                  const pct = item.denominator > 0 ? Math.round((item.numerator / item.denominator) * 100) : 0
                  return (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between text-xs font-mono text-white/60">
                        <span>{item.label}</span>
                        <span className="font-bold" style={{ color: pct > 0 ? item.color : 'rgba(255,255,255,0.3)' }}>{pct}%</span>
                      </div>
                      <div className="h-2 w-full bg-white/[0.04] rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full transition-all duration-1000"
                          style={{ width: `${pct}%`, background: item.color, boxShadow: `0 0 8px ${item.color}40` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 7. OPPORTUNITY RADAR ── */}
      {activeTab === 'radar' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-[#0f0f0f]/80 border border-white/[0.06] rounded-3xl p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#00c781]" /> Opportunity Radar Alerts
              </h3>
              <span className="text-[10px] font-mono text-white/30 bg-white/[0.03] border border-white/[0.05] px-3 py-1.5 rounded-lg">
                {opportunities?.filter((o: any) => !o.dismissed).length ?? 0} Active Alerts
              </span>
            </div>
            
            <div className="grid grid-cols-1 gap-4">
              {opportunities && opportunities.length > 0 ? (
                opportunities.map((alert: any) => (
                  <div key={alert._id} className={`p-5 rounded-2xl border flex items-center justify-between gap-6 transition-all duration-300 hover:-translate-y-0.5 ${
                    alert.seen ? 'bg-white/[0.01] border-white/[0.04]' : 'bg-[#00c781]/5 border-[#00c781]/20'
                  }`}>
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-[#00c781]/20 text-[#00c781] text-[9px] px-2 py-0.5 rounded font-mono uppercase font-bold">
                          +{alert.scoreIncrease}% Match Boost
                        </span>
                        <span className="text-[10px] text-white/35 font-mono">{new Date(alert.createdAt).toLocaleDateString()}</span>
                        {!alert.seen && <span className="w-1.5 h-1.5 rounded-full bg-[#00c781] animate-pulse" />}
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
                          className="bg-[#00c781]/15 hover:bg-[#00c781]/25 border border-[#00c781]/25 text-[#00c781] text-[10px] px-3 py-1.5 rounded-lg transition-all font-bold"
                        >
                          Mark Seen
                        </button>
                      )}
                      <button
                        onClick={() => dismissOpportunity({ id: alert._id })}
                        className="text-white/30 hover:text-red-400 px-2 py-1.5 text-[10px] rounded-lg hover:bg-white/[0.03] transition-colors font-mono"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#00c781]/10 border border-[#00c781]/15 flex items-center justify-center">
                    <Compass className="w-6 h-6 text-[#00c781]/50" />
                  </div>
                  <p className="text-white/30 text-sm">All alerts cleared. Radar is scanning for new opportunities.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
