'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useAuth } from "@/components/auth/custom-auth"
import { X, Zap, CheckCircle, AlertCircle, ChevronRight, Loader2 } from 'lucide-react'
import { prepareApplication, submitApplication } from '@/lib/api'
import type { MatchResult, ApplicationQuestion } from '@/lib/types'
import { useMutation } from '@/lib/convex-supabase-mock'
import { api } from '../../../convex/_generated/api'

interface ApplyModalProps {
  match: MatchResult
  onClose: () => void
  onSuccess: () => void
}

type Step = 'prepare' | 'review' | 'submit' | 'success' | 'error'

function Confetti({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!active || !ref.current) return
    const el = ref.current
    const colors = ['#5b73ff', '#00c781', '#f59e0b', '#a78bfa', '#ff9500']
    const particles = Array.from({ length: 40 }, (_, i) => {
      const p = document.createElement('div')
      p.style.cssText = `
        position:absolute; width:${Math.random() * 8 + 4}px; height:${Math.random() * 8 + 4}px;
        background:${colors[i % colors.length]}; border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
        top:50%; left:50%; pointer-events:none;
      `
      el.appendChild(p)
      return p
    })
    particles.forEach(p => {
      const angle = Math.random() * Math.PI * 2
      const dist  = Math.random() * 200 + 80
      gsap.fromTo(p,
        { x: 0, y: 0, opacity: 1, scale: 1 },
        {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          opacity: 0,
          scale: 0,
          duration: 1.2 + Math.random() * 0.5,
          ease: 'power2.out',
          onComplete: () => p.remove(),
        }
      )
    })
  }, [active])
  return <div ref={ref} className="absolute inset-0 overflow-hidden pointer-events-none" />
}

export function ApplyModal({ match, onClose, onSuccess }: ApplyModalProps) {
  const backdropRef   = useRef<HTMLDivElement>(null)
  const modalRef      = useRef<HTMLDivElement>(null)
  const coverLetterRef = useRef<HTMLTextAreaElement>(null)

  const [step, setStep]               = useState<Step>('prepare')
  const [coverLetter, setCoverLetter] = useState('')
  const [questions, setQuestions]     = useState<ApplicationQuestion[]>([])
  const [error, setError]             = useState('')
  const [showConfetti, setShowConfetti] = useState(false)

  const { userId, getToken } = useAuth()
  const saveApplication = useMutation(api.applications.save)

  // ── Typewriter effect for cover letter ───────────────────
  const typewriterRef = useRef<gsap.core.Tween | null>(null)
  const typeOut = useCallback((text: string) => {
    const el = coverLetterRef.current
    if (!el) return
    let i = 0
    el.value = ''
    typewriterRef.current?.kill()
    typewriterRef.current = gsap.to({ }, {
      duration: text.length * 0.018,
      ease: 'none',
      onUpdate(this: gsap.core.Tween) {
        const progress = this.progress()
        const chars    = Math.floor(progress * text.length)
        if (chars !== i) {
          i = chars
          el.value = text.slice(0, i)
          el.scrollTop = el.scrollHeight
        }
      },
      onComplete: () => setCoverLetter(text),
    })
  }, [])

  // ── Entrance animation ────────────────────────────────────
  useGSAP(() => {
    gsap.fromTo(backdropRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.25, ease: 'power2.out' }
    )
    gsap.fromTo(modalRef.current,
      { y: 60, opacity: 0, scale: 0.96 },
      { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'expo.out' }
    )
  })

  // ── Close animation ───────────────────────────────────────
  const handleClose = () => {
    gsap.to(modalRef.current, { y: 40, opacity: 0, scale: 0.96, duration: 0.3 })
    gsap.to(backdropRef.current, {
      opacity: 0, duration: 0.25, delay: 0.1,
      onComplete: onClose,
    })
  }

  // ── Prepare ───────────────────────────────────────────────
  useEffect(() => {
    const prepare = async () => {
      try {
        const token = await getToken()
        if (!token) return
        const data = await prepareApplication({
          jobId:          match.jobId,
          companySlug:    match.job.company.slug,
          atsPlatform:    match.job.company.atsPlatform,
          jobExternalId:  match.job.externalId,
          jobTitle:       match.job.title,
          jobDescription: match.job.description.slice(0, 1500),
          companyName:    match.job.company.name,
          token,
        })
        setQuestions(data.questions)
        setStep('review')
        typeOut(data.coverLetter)
      } catch (e: any) {
        setError(e?.response?.data?.detail ?? 'Failed to prepare application')
        setStep('error')
      }
    }
    prepare()
  }, [getToken, match, typeOut])

  // ── Submit ────────────────────────────────────────────────
  const handleSubmit = async () => {
    setStep('submit')
    try {
      const token = await getToken()
      if (!token) return
      await submitApplication({
        jobId:          match.jobId,
        companySlug:    match.job.company.slug,
        atsPlatform:    match.job.company.atsPlatform,
        jobExternalId:  match.job.externalId,
        coverLetter,
        questionAnswers: questions.map(q => ({ questionId: q.id, answer: q.answer })),
        token,
      })
      await saveApplication({
        userId:     userId ?? '',
        jobId:      match.jobId as any,
        status:     "applied",
        coverLetter,
        appliedAt:  Date.now(),
      })
      setStep('success')
      setShowConfetti(true)
      setTimeout(onSuccess, 2500)
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? 'Submission failed')
      setStep('error')
    }
  }

  const updateAnswer = (id: string, val: string) => {
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, answer: val } : q))
  }

  return (
    <>
      {/* Backdrop */}
      <div
        ref={backdropRef}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(12px)' }}
        onClick={(e) => { if (e.target === e.currentTarget) handleClose() }}
      >
        {/* Modal */}
        <div
          ref={modalRef}
          className="relative w-full max-w-[680px] max-h-[90vh] overflow-y-auto rounded-2xl
                     border border-white/[0.09]"
          style={{ background: '#111' }}
        >
          <Confetti active={showConfetti} />

          {/* ── Header ──────────────────────────────────── */}
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#111] border-b border-white/[0.06]">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#5b73ff] fill-current" />
                Apply to {match.job.company.name}
              </h2>
              <p className="text-xs text-white/45 mt-0.5">{match.job.title}</p>
            </div>
            <button
              onClick={handleClose}
              className="text-white/30 hover:text-white/70 p-1.5 rounded-lg hover:bg-white/[0.04] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* ── Body ────────────────────────────────────── */}
          <div className="p-6">
            {step === 'prepare' && (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin mb-4" />
                <h3 className="font-display text-sm font-semibold text-white mb-1">
                  Tailoring Cover Letter & Questions
                </h3>
                <p className="text-xs text-white/35 max-w-sm leading-relaxed">
                  Our AI is currently analyzing the job description to craft a custom cover letter and set up relevant application answers.
                </p>
              </div>
            )}

            {step === 'review' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] text-white/35 font-mono uppercase tracking-wider mb-2">
                    Custom Cover Letter
                  </label>
                  <textarea
                    ref={coverLetterRef}
                    defaultValue={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    className="w-full h-48 bg-white/[0.02] border border-white/[0.08] rounded-xl p-4
                               text-sm text-white/80 focus:outline-none focus:border-[#5b73ff] transition-all
                               font-sans leading-relaxed resize-none"
                  />
                </div>

                {questions.length > 0 && (
                  <div className="space-y-4">
                    <label className="block text-[10px] text-white/35 font-mono uppercase tracking-wider">
                      Application Questions
                    </label>
                    {questions.map((q) => (
                      <div key={q.id} className="space-y-2">
                        <p className="text-xs text-white/60">
                          {q.question}
                          {q.required && <span className="text-[#ff4545] ml-1">*</span>}
                        </p>
                        <input
                          type="text"
                          value={q.answer}
                          onChange={(e) => updateAnswer(q.id, e.target.value)}
                          className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-4 py-3
                                     text-sm text-white/80 focus:outline-none focus:border-[#5b73ff] transition-all"
                          placeholder="Provide your answer..."
                        />
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={handleSubmit}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold
                             text-white transition-all hover:opacity-95 active:scale-[0.98] mt-4"
                  style={{
                    background: '#5b73ff',
                    boxShadow: '0 0 16px rgba(91,115,255,0.2)',
                  }}
                >
                  Submit Application <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {step === 'submit' && (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-[#00c781] animate-spin mb-4" />
                <h3 className="font-display text-sm font-semibold text-white mb-1">
                  Submitting Application
                </h3>
                <p className="text-xs text-white/35 max-w-sm leading-relaxed">
                  Connecting to the {match.job.company.atsPlatform} API and submitting your profile details.
                </p>
              </div>
            )}

            {step === 'success' && (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-full bg-[#00c781]/10 border border-[#00c781]/30
                                flex items-center justify-center mb-4">
                  <CheckCircle className="w-6 h-6 text-[#00c781]" />
                </div>
                <h3 className="font-display text-base font-bold text-white mb-1">
                  Application Sent!
                </h3>
                <p className="text-xs text-white/35 max-w-sm leading-relaxed">
                  Your tailored profile and cover letter were successfully submitted to {match.job.company.name}.
                </p>
              </div>
            )}

            {step === 'error' && (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-full bg-[#ff4545]/10 border border-[#ff4545]/30
                                flex items-center justify-center mb-4">
                  <AlertCircle className="w-6 h-6 text-[#ff4545]" />
                </div>
                <h3 className="font-display text-sm font-semibold text-white mb-1">
                  Submission Failed
                </h3>
                <p className="text-xs text-[#ff4545]/80 max-w-sm leading-relaxed mb-6">
                  {error}
                </p>
                <button
                  onClick={() => setStep('review')}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08]
                             border border-white/[0.08] text-white/80 transition-all hover:text-white"
                >
                  Review and Try Again
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
