'use client'

import { useRef, useState, useCallback } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useDropzone } from 'react-dropzone'
import { useMutation } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { api } from '../../../../convex/_generated/api'
import { uploadResume } from '@/lib/api'
import type { ParsedProfile } from '@/lib/types'
import { Upload, FileText, CheckCircle, Zap, ArrowRight, AlertCircle } from 'lucide-react'

type Phase = 'idle' | 'uploading' | 'parsing' | 'done' | 'error'

const PHASES: Record<string, { label: string; progress: number }> = {
  uploading: { label: 'Uploading file...',       progress: 25 },
  parsing:   { label: 'Extracting text...',       progress: 55 },
  ai:        { label: 'AI building profile...',   progress: 85 },
  done:      { label: 'Profile complete',         progress: 100 },
}

function SkillPill({ label, color }: { label: string; color?: string }) {
  return (
    <span
      className="px-2.5 py-1 rounded-lg text-[11px] font-mono border skill-pill"
      style={{
        color:      color ?? 'rgba(255,255,255,0.5)',
        background: color ? `${color}12` : 'rgba(255,255,255,0.04)',
        borderColor: color ? `${color}25` : 'rgba(255,255,255,0.07)',
      }}
    >
      {label}
    </span>
  )
}

export default function UploadPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const dropRef      = useRef<HTMLDivElement>(null)
  const progressRef  = useRef<HTMLDivElement>(null)
  const router       = useRouter()
  const { getToken, userId } = useAuth()

  const saveResume   = useMutation(api.resumes.save)

  const [phase,   setPhase]   = useState<Phase>('idle')
  const [phaseKey, setPhaseKey] = useState('uploading')
  const [profile, setProfile] = useState<ParsedProfile | null>(null)
  const [error,   setError]   = useState('')
  const [fileName, setFileName] = useState('')

  useGSAP(() => {
    gsap.fromTo('.upload-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
    if (dropRef.current) {
      gsap.fromTo(dropRef.current,
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, delay: 0.2, ease: 'power3.out' }
      )
    }
    // Float animation on the icon
    gsap.to('.upload-icon', {
      y: -8, duration: 2, ease: 'sine.inOut', yoyo: true, repeat: -1,
    })
  }, { scope: containerRef })

  const animateProgress = (to: number) => {
    if (!progressRef.current) return
    gsap.to(progressRef.current, {
      width: `${to}%`, duration: 0.6, ease: 'power2.out',
    })
  }

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.pdf')) {
      setError('Only PDF files accepted')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File too large — max 5MB')
      return
    }

    setFileName(file.name)
    setError('')
    setPhase('uploading')
    setPhaseKey('uploading')
    animateProgress(25)

    try {
      const token = await getToken()
      if (!token) throw new Error('Not authenticated')

      // Simulate parsing phase
      setTimeout(() => { setPhaseKey('parsing');  animateProgress(55)  }, 800)
      setTimeout(() => { setPhaseKey('ai');        animateProgress(85)  }, 1800)

      const data = await uploadResume(file, token)

      // Save to Convex
      await saveResume({
        userId:        userId!,
        fileName:      file.name,
        rawText:       data.raw_text ?? '',
        parsedProfile: data.profile,
        isActive:      true,
      })

      setPhaseKey('done')
      animateProgress(100)
      setProfile(data.profile)
      setPhase('done')

      // Stagger in profile cards
      setTimeout(() => {
        gsap.fromTo('.profile-card',
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, stagger: 0.08, ease: 'power3.out' }
        )
        gsap.fromTo('.skill-pill',
          { scale: 0.8, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.3, stagger: 0.025, ease: 'back.out(1.2)' }
        )
      }, 100)

    } catch (e: any) {
      setError(e?.response?.data?.detail ?? e.message ?? 'Upload failed')
      setPhase('error')
    }
  }, [getToken, userId, saveResume])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: files => files[0] && handleFile(files[0]),
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
  })

  // Drag hover animations
  const onDragEnter = () => {
    gsap.to(dropRef.current, {
      borderColor: '#5b73ff', backgroundColor: 'rgba(91,115,255,0.04)',
      duration: 0.2,
    })
    gsap.to('.upload-icon', { scale: 1.15, color: '#5b73ff', duration: 0.2 })
  }
  const onDragLeave = () => {
    gsap.to(dropRef.current, {
      borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'transparent',
      duration: 0.2,
    })
    gsap.to('.upload-icon', { scale: 1, color: 'rgba(255,255,255,0.2)', duration: 0.2 })
  }

  return (
    <div ref={containerRef} className="max-w-2xl mx-auto">

      {/* Header */}
      <div className="upload-header mb-10">
        <p className="text-xs text-white/30 font-mono uppercase tracking-[0.12em] mb-2">
          Step 1 of 1
        </p>
        <h1 className="font-display text-4xl font-bold">Upload Resume</h1>
        <p className="text-white/40 mt-2 text-sm">
          One upload. We extract everything. Never type your info again.
        </p>
      </div>

      {/* Drop zone — idle + uploading states */}
      {phase !== 'done' && (
        <div
          ref={dropRef}
          {...getRootProps({
            onDragEnter, onDragLeave,
          })}
          className="border-2 border-dashed border-white/[0.08] rounded-2xl p-16
                     flex flex-col items-center text-center cursor-pointer
                     transition-all hover:border-white/[0.15]"
        >
          <input {...getInputProps()} />

          {phase === 'idle' && (
            <>
              <FileText className="upload-icon w-14 h-14 text-white/20 mb-5" />
              <h3 className="font-display text-xl font-semibold mb-2">
                {isDragActive ? 'Drop it here' : 'Drop your resume here'}
              </h3>
              <p className="text-white/30 text-sm mb-6">
                or click to browse · PDF only · Max 5MB
              </p>
              <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.1]
                              text-sm text-white/50 hover:text-white/80 hover:border-white/20
                              transition-all">
                <Upload className="w-4 h-4" />
                Browse files
              </div>
            </>
          )}

          {(phase === 'uploading' || phase === 'parsing') && (
            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-white/60 font-mono">{PHASES[phaseKey]?.label}</p>
                <span className="text-xs text-white/30 font-mono">
                  {PHASES[phaseKey]?.progress}%
                </span>
              </div>
              <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden mb-6">
                <div
                  ref={progressRef}
                  className="h-full rounded-full"
                  style={{ width: '0%', background: '#5b73ff', boxShadow: '0 0 10px #5b73ff80' }}
                />
              </div>
              <p className="text-xs text-white/25 font-mono">{fileName}</p>
            </div>
          )}

          {phase === 'error' && (
            <div className="flex flex-col items-center gap-3">
              <AlertCircle className="w-10 h-10 text-[#ff4545]" />
              <p className="text-sm text-[#ff4545]">{error}</p>
              <button
                onClick={e => { e.stopPropagation(); setPhase('idle'); setError('') }}
                className="text-xs text-white/40 hover:text-white/70 transition-colors mt-2"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      )}

      {/* Done — Profile preview */}
      {phase === 'done' && profile && (
        <div className="space-y-4">
          {/* Success bar */}
          <div className="profile-card flex items-center gap-3 bg-[#00c781]/10 border
                          border-[#00c781]/20 rounded-2xl px-5 py-4">
            <CheckCircle className="w-5 h-5 text-[#00c781] flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-white">Profile extracted successfully</p>
              <p className="text-xs text-white/40">{fileName}</p>
            </div>
            <div className="h-1 w-24 bg-[#00c781]/20 rounded-full overflow-hidden">
              <div className="h-full w-full bg-[#00c781] rounded-full" />
            </div>
          </div>

          {/* Summary */}
          <div className="profile-card bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5">
            <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
              Profile Summary
            </p>
            <p className="text-sm text-white/60 leading-relaxed">{profile.summary}</p>
            <div className="grid grid-cols-3 gap-3 mt-4">
              {[
                { label: 'Experience', value: `${profile.experienceYears}y` },
                { label: 'Skills',     value: Object.values(profile.skills).flat().length },
                { label: 'Projects',   value: profile.projects.length },
              ].map(s => (
                <div key={s.label} className="bg-white/[0.03] rounded-xl p-3 text-center">
                  <p className="font-display font-bold text-2xl text-white">{s.value}</p>
                  <p className="text-[10px] text-white/30 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div className="profile-card bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5">
            <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
              Skills Extracted
            </p>
            <div className="space-y-3">
              {[
                { label: 'Languages',  items: profile.skills.programmingLanguages, color: '#5b73ff' },
                { label: 'Frameworks', items: profile.skills.frameworks,            color: '#00c781' },
                { label: 'Tools',      items: profile.skills.tools,                 color: '#f59e0b' },
                { label: 'Cloud',      items: profile.skills.cloud,                 color: '#a78bfa' },
              ].filter(g => g.items.length > 0).map(g => (
                <div key={g.label}>
                  <p className="text-[9px] text-white/20 font-mono mb-1.5">{g.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {g.items.map(s => (
                      <SkillPill key={s} label={s} color={g.color} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Education */}
          {profile.education.length > 0 && (
            <div className="profile-card bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5">
              <p className="text-[10px] text-white/25 font-mono uppercase tracking-[0.12em] mb-3">
                Education
              </p>
              {profile.education.slice(0, 2).map((e, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-[#5b73ff] mt-1.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-white/70">{e.degree} in {e.field}</p>
                    <p className="text-xs text-white/35">{e.institution} · {e.endYear ?? 'Present'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CTA */}
          <div className="profile-card flex items-center justify-between
                          bg-[#5b73ff]/10 border border-[#5b73ff]/20 rounded-2xl px-5 py-4">
            <div>
              <p className="text-sm font-medium text-white">Ready to see your matches?</p>
              <p className="text-xs text-white/40 mt-0.5">
                Running matching across 300+ companies now...
              </p>
            </div>
            <button
              onClick={() => router.push('/dashboard/results')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold
                         text-white transition-colors"
              style={{ background: '#5b73ff' }}
            >
              <Zap className="w-4 h-4" />
              See matches <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
