import type { ParsedProfile, ApplicationQuestion } from './types'
import { fetchWithAuth } from './api/client'

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'

export async function uploadResume(file: File, token: string): Promise<{ raw_text?: string; profile: ParsedProfile }> {
  // Upload to Convex storage first, then trigger backend processing
  // For now, use the backend's resume processing endpoint directly
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${BACKEND_URL}/api/resume/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  })

  if (!response.ok) {
    // Fallback: try the legacy process endpoint
    const fallbackResponse = await fetch(`/api/resume/process`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fileStorageId: 'pending', userId: 'current' })
    })

    if (!fallbackResponse.ok) {
      throw new Error('Resume upload failed')
    }

    return fallbackResponse.json()
  }

  return response.json()
}

export async function runMatching(token: string): Promise<any> {
  const response = await fetch(`/api/matching/run`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      resumeId: 'active',
      jobIds: []
    })
  })

  if (!response.ok) {
    throw new Error('Matching failed')
  }

  return response.json()
}

export async function prepareApplication(args: {
  jobId: string
  companySlug: string
  atsPlatform: string
  jobExternalId: string
  jobTitle: string
  jobDescription: string
  companyName: string
  token: string
}): Promise<{ questions: ApplicationQuestion[]; coverLetter: string }> {
  const response = await fetch(`${BACKEND_URL}/api/applications/prepare`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${args.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      jobId: args.jobId,
      jobTitle: args.jobTitle,
      jobDescription: args.jobDescription,
      companyName: args.companyName,
      companySlug: args.companySlug,
      atsPlatform: args.atsPlatform
    })
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || 'Failed to prepare application')
  }

  const data = await response.json()

  return {
    coverLetter: data.coverLetter || '',
    questions: (data.questions || []).map((q: any, i: number) => ({
      id: q.id || `q-${i}`,
      question: q.question || q.text || '',
      answer: q.answer || '',
      required: q.required ?? false
    }))
  }
}

export async function submitApplication(args: {
  jobId: string
  companySlug: string
  atsPlatform: string
  jobExternalId: string
  coverLetter: string
  questionAnswers: { questionId: string; answer: string }[]
  token: string
}): Promise<any> {
  // Track the application in ATLAS (the actual ATS submission happens
  // via the browser extension auto-fill + human Submit click)
  const response = await fetch(`${BACKEND_URL}/api/applications/track`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${args.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      jobId: args.jobId,
      jobTitle: args.companySlug, // Will be overwritten with actual title in the component
      companyName: args.companySlug,
      jobUrl: '',
      status: 'opened',
      coverLetter: args.coverLetter,
      atsPlatform: args.atsPlatform,
      appliedVia: 'dashboard'
    })
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || 'Application tracking failed')
  }

  return response.json()
}
