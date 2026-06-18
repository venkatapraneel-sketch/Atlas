'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useDropzone } from 'react-dropzone'
import { useMutation, useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { api } from '../../../../convex/_generated/api'
import { Upload, FileText, CheckCircle, Zap, ArrowRight, AlertCircle, Loader2 } from 'lucide-react'

type Phase = 'idle' | 'uploading' | 'parsing' | 'done' | 'error'

const PHASES: Record<string, { label: string; progress: number }> = {
  uploading: { label: 'Uploading file...',       progress: 25 },
  parsing:   { label: 'Extracting text...',       progress: 55 },
  ai:        { label: 'AI building profile...',   progress: 85 },
  done:      { label: 'Profile complete',         progress: 100 },
}

export default function UploadPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef  = useRef<HTMLDivElement>(null)
  const router       = useRouter()
  const auth = useAuth()
  const userId = auth.userId
  const getToken = auth.getToken

  // Convex mutations
  const generateUploadUrl = useMutation(api.resumes.generateUploadUrl)
  const createResume = useMutation(api.resumes.create)
  const createJob = useMutation(api.processingJobs.create)

  // Polling job status
  const [jobId, setJobId] = useState<any>(null)
  const jobStatus = useQuery(api.processingJobs.status, jobId ? { jobId } : "skip")

  const [phase,   setPhase]   = useState<Phase>('idle')
  const [phaseKey, setPhaseKey] = useState('uploading')
  const [error,   setError]   = useState('')
  const [fileName, setFileName] = useState('')
  const [resumeId, setResumeId] = useState<string | null>(null)

  useGSAP(() => {
    gsap.fromTo('.upload-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
    gsap.fromTo('.drop-zone',
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, delay: 0.2, ease: 'power3.out' }
    )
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

  // React to job status changes from Convex
  useEffect(() => {
    if (!jobStatus) return

    if (jobStatus.status === 'processing') {
      setPhaseKey('parsing')
      animateProgress(55)
    } else if (jobStatus.status === 'extracting') {
      setPhaseKey('ai')
      animateProgress(85)
    } else if (jobStatus.status === 'completed') {
      setPhaseKey('done')
      animateProgress(100)
      setPhase('done')
      setTimeout(() => {
        router.push('/profile/review')
      }, 1000)
    } else if (jobStatus.status === 'failed') {
      if (jobStatus.error === 'SCANNED_PDF') {
        setError('SCANNED_PDF')
        setPhase('error')
      } else {
        setError(jobStatus.error || 'Failed to process resume')
        setPhase('error')
      }
    }
  }, [jobStatus, router])

  const handleFile = useCallback(async (file: File) => {
    const isDocx = file.name.endsWith('.docx')
    const isPdf = file.name.endsWith('.pdf')
    
    if (!isPdf && !isDocx) {
      setError('Only PDF or Word (.docx) files accepted')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File too large — max 10MB')
      return
    }

    setFileName(file.name)
    setError('')
    setPhase('uploading')
    setPhaseKey('uploading')
    animateProgress(25)

    try {
      // Auth bypass: getToken() returns null when Clerk is not active.
      // The backend verify_token is already bypassed, so any token string works.
      const token = (await getToken()) || 'bypass-token-for-testing'
      if (!token) throw new Error('Not authenticated')

      // 1. Get Convex Upload URL
      const uploadUrl = await generateUploadUrl()

      // 2. Upload file directly to Convex Storage
      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
        },
        body: file,
      })
      if (!uploadResponse.ok) {
        throw new Error('Failed to upload file to Convex storage')
      }
      const { storageId } = await uploadResponse.json()

      // 3. Create Resume draft entry
      const fileFormat = isDocx ? 'docx' : 'pdf'
      const createdResumeId = await createResume({
        clerkId: userId!,
        fileName: file.name,
        fileStorageId: storageId,
        fileFormat,
      })
      setResumeId(createdResumeId)

      // 4. Create Background Job entry
      const createdJobId = await createJob({
        clerkId: userId!,
        jobType: 'resume_parse',
        status: 'pending',
        targetId: createdResumeId,
      })
      setJobId(createdJobId)

      // 5. Trigger stateless backend parser
      const processResponse = await fetch('/api/resume/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          resumeId: createdResumeId,
          fileStorageId: storageId,
        }),
      })

      if (!processResponse.ok) {
        const errorData = await processResponse.json().catch(() => ({}))
        if (processResponse.status === 422 && errorData.detail === 'SCANNED_PDF') {
          setError('SCANNED_PDF')
          setPhase('error')
          return
        }
        throw new Error(errorData.detail || 'Failed to process resume')
      }

    } catch (e: any) {
      console.error(e)
      setError(e.message || 'Upload failed')
      setPhase('error')
    }
  }, [getToken, userId, generateUploadUrl, createResume, createJob])

  const handleBypass = async () => {
    if (!resumeId) return
    setError('')
    setPhase('uploading')
    setPhaseKey('ai')
    animateProgress(85)
    
    try {
      const token = (await getToken()) || 'bypass-token-for-testing'
      const bypassResponse = await fetch('/api/resume/manual-bypass', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ resumeId }),
      })
      
      if (!bypassResponse.ok) {
        throw new Error('Failed to bypass auto-fill')
      }
      
      router.push('/profile/review')
    } catch (e: any) {
      setError(e.message || 'Bypass failed')
      setPhase('error')
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: files => files[0] && handleFile(files[0]),
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    multiple: false,
  })

  // Drag hover animations
  const onDragEnter = () => {
    gsap.to('.drop-zone', {
      borderColor: '#5b73ff', backgroundColor: 'rgba(91,115,255,0.04)',
      duration: 0.2,
    })
    gsap.to('.upload-icon', { scale: 1.15, color: '#5b73ff', duration: 0.2 })
  }
  const onDragLeave = () => {
    gsap.to('.drop-zone', {
      borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'transparent',
      duration: 0.2,
    })
    gsap.to('.upload-icon', { scale: 1, color: 'rgba(255,255,255,0.2)', duration: 0.2 })
  }

  return (
    <div ref={containerRef} className="max-w-2xl mx-auto relative select-none">
      
      {/* Scanned PDF Warning Modal */}
      {error === 'SCANNED_PDF' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0f0f0f] border border-white/[0.08] max-w-md w-full rounded-2xl p-6 space-y-6 shadow-2xl relative select-text">
            <div className="flex items-center gap-3 text-[#f59e0b]">
              <AlertCircle className="w-8 h-8 flex-shrink-0" />
              <h3 className="text-lg font-bold text-white">Scanned PDF Detected</h3>
            </div>
            <p className="text-sm text-white/60 leading-relaxed font-light">
              We detected that your resume is formatted as a flat image scan. To parse your profile details automatically, please upload a text-based PDF or DOCX file (e.g., exported directly from Word, Google Docs, or Canva).
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleBypass}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-all cursor-pointer"
              >
                Skip Auto-Fill (Enter manually)
              </button>
              <button
                onClick={() => {
                  setPhase('idle')
                  setError('')
                  setJobId(null)
                  setResumeId(null)
                }}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white/60 hover:text-white border border-white/[0.06] hover:border-white/20 transition-all cursor-pointer"
              >
                Try Re-upload
              </button>
            </div>
          </div>
        </div>
      )}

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
          {...getRootProps({
            onDragEnter, onDragLeave,
          })}
          className="drop-zone border-2 border-dashed border-white/[0.08] rounded-2xl p-16
                     flex flex-col items-center text-center cursor-pointer
                     transition-all hover:border-white/[0.15]"
          suppressHydrationWarning
        >
          <input {...getInputProps()} />

          {phase === 'idle' && (
            <>
              <FileText className="upload-icon w-14 h-14 text-white/20 mb-5" />
              <h3 className="font-display text-xl font-semibold mb-2" suppressHydrationWarning>
                {isDragActive ? 'Drop it here' : 'Drop your resume here'}
              </h3>
              <p className="text-white/30 text-sm mb-6">
                or click to browse · PDF, DOCX · Max 10MB
              </p>
              <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.1]
                              text-sm text-white/50 hover:text-white/80 hover:border-white/20
                              transition-all" suppressHydrationWarning>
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

          {phase === 'error' && error !== 'SCANNED_PDF' && (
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

      {/* Done — Processing Successful loader */}
      {phase === 'done' && (
        <div className="space-y-4">
          <div className="flex items-center justify-center p-16 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl">
            <div className="flex flex-col items-center gap-4 text-center">
              <CheckCircle className="w-12 h-12 text-[#00c781]" />
              <h3 className="font-display text-xl font-semibold text-white">Extraction Successful</h3>
              <p className="text-white/40 text-sm">Redirecting to profile review screen...</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
