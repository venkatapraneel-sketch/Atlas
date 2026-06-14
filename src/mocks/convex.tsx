'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Application, MatchResult, AppStatus } from '@/lib/types'

// Simple pub-sub for synchronizing queries and mutations across components
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(l => l())

const MOCK_JOBS = [
  {
    id: "job-1",
    title: "Senior Full Stack Engineer",
    description: "Build premium frontends using React, Next.js, and WebGL, and scale high-throughput Node.js microservices. You will work on collaborative real-time editing features and canvas rendering optimization.",
    location: "San Francisco, CA",
    locationType: "hybrid" as const,
    applyUrl: "https://google.com/careers",
    externalId: "ext-1",
    company: {
      name: "Google",
      slug: "google",
      tier: 1 as const,
      atsPlatform: "greenhouse"
    }
  },
  {
    id: "job-2",
    title: "Frontend Developer (Core UI)",
    description: "Design and implement Stripe's design system components. Optimize accessibility, bundle size, and micro-interactions. Experience with Tailwind, Radix UI, and motion libraries like Framer Motion or GSAP is highly valued.",
    location: "Remote",
    locationType: "remote" as const,
    applyUrl: "https://stripe.com/jobs",
    externalId: "ext-2",
    company: {
      name: "Stripe",
      slug: "stripe",
      tier: 2 as const,
      atsPlatform: "ashby"
    }
  },
  {
    id: "job-3",
    title: "Product Engineer",
    description: "Create developer tools that simplify next-generation web deployment. Work directly on Vercel's hosting platform dashboard. Deep knowledge of React Server Components, serverless architecture, and Edge runtime is required.",
    location: "Remote",
    locationType: "remote" as const,
    applyUrl: "https://vercel.com/careers",
    externalId: "ext-3",
    company: {
      name: "Vercel",
      slug: "vercel",
      tier: 2 as const,
      atsPlatform: "lever"
    }
  },
  {
    id: "job-4",
    title: "Software Engineer, Streaming Infrastructure",
    description: "Scale high-throughput video streaming pipelines that deliver content to over 200 million users. Build systems in Rust, Go, or C++. Familiarity with CDN architecture, codecs, and low-latency network protocol tuning is required.",
    location: "Los Gatos, CA",
    locationType: "onsite" as const,
    applyUrl: "https://netflix.com/jobs",
    externalId: "ext-4",
    company: {
      name: "Netflix",
      slug: "netflix",
      tier: 1 as const,
      atsPlatform: "greenhouse"
    }
  },
  {
    id: "job-5",
    title: "Lead Frontend Architect",
    description: "Lead the frontend architecture of our real-time matching application. Implement premium designs, smooth animations, and robust drag-and-drop mechanics. Build a resilient front-end caching layer and optimize client performance.",
    location: "New York, NY",
    locationType: "hybrid" as const,
    applyUrl: "https://clerk.com/careers",
    externalId: "ext-5",
    company: {
      name: "Clerk",
      slug: "clerk",
      tier: 5 as const,
      atsPlatform: "ashby"
    }
  }
]

const MOCK_MATCH_RESULTS: MatchResult[] = [
  {
    id: "match-1",
    jobId: "job-1",
    matchScore: 0.94,
    difficulty: "medium",
    overallRank: 1,
    fitReasons: [
      "Your profile highlights 5+ years of React and Node.js experience matching the core requirements.",
      "Extensive experience with canvas and interactive WebGL elements matches the job specification."
    ],
    missingSkills: ["Rust"],
    job: MOCK_JOBS[0]
  },
  {
    id: "match-2",
    jobId: "job-2",
    matchScore: 0.88,
    difficulty: "hard",
    overallRank: 2,
    fitReasons: [
      "Staged motion and design systems experience is a direct match.",
      "Proficient in Tailwind CSS and clean UI components design."
    ],
    missingSkills: ["Radix UI"],
    job: MOCK_JOBS[1]
  },
  {
    id: "match-3",
    jobId: "job-3",
    matchScore: 0.92,
    difficulty: "medium",
    overallRank: 3,
    fitReasons: [
      "Proven track record building complex dashboards in Next.js.",
      "Expert knowledge of React Server Components and App Router architecture."
    ],
    missingSkills: [],
    job: MOCK_JOBS[2]
  },
  {
    id: "match-4",
    jobId: "job-4",
    matchScore: 0.76,
    difficulty: "very_hard",
    overallRank: 4,
    fitReasons: [
      "Strong foundational skills in distributed systems and performance optimization."
    ],
    missingSkills: ["Rust", "Go", "Low-level Networking"],
    job: MOCK_JOBS[3]
  },
  {
    id: "match-5",
    jobId: "job-5",
    matchScore: 0.84,
    difficulty: "easy",
    overallRank: 5,
    fitReasons: [
      "Demonstrated ability to implement beautiful high-fidelity designs and drag-and-drop systems.",
      "Solid experience leading junior developers and planning frontend features."
    ],
    missingSkills: [],
    job: MOCK_JOBS[4]
  }
]

const getLocalStorage = (key: string, defaultValue: any) => {
  if (typeof window === 'undefined') return defaultValue
  const saved = localStorage.getItem(key)
  return saved ? JSON.parse(saved) : defaultValue
}

const setLocalStorage = (key: string, value: any) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(value))
    notify()
  }
}

export function useQuery(queryName: string, args?: any): any {
  const [data, setData] = useState<any>(null)

  const update = useCallback(() => {
    if (queryName === 'jobs:getMatchResults') {
      const matches = getLocalStorage('atlas_match_results', MOCK_MATCH_RESULTS)
      setData(matches)
    } else if (queryName === 'jobs:getSavedIds') {
      const savedIds = getLocalStorage('atlas_saved_job_ids', [])
      setData(savedIds)
    } else if (queryName === 'applications:getAll') {
      const apps = getLocalStorage('atlas_applications', [])
      const matches = getLocalStorage('atlas_match_results', MOCK_MATCH_RESULTS) as MatchResult[]
      const enrichedApps = apps.map((app: any) => {
        const match = matches.find(m => m.jobId === app.jobId)
        return {
          ...app,
          job: match ? match.job : MOCK_JOBS.find(j => j.id === app.jobId)
        }
      })
      setData(enrichedApps)
    } else if (queryName === 'applications:getJobIds') {
      const apps = getLocalStorage('atlas_applications', [])
      setData(apps.map((a: any) => a.jobId))
    }
  }, [queryName])

  useEffect(() => {
    update()
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [update])

  return data
}

export function useMutation(mutationName: string): any {
  return async (args: any) => {
    if (mutationName === 'jobs:saveJob') {
      const savedIds = getLocalStorage('atlas_saved_job_ids', [])
      if (!savedIds.includes(args.jobId)) {
        const next = [...savedIds, args.jobId]
        setLocalStorage('atlas_saved_job_ids', next)
      }
    } else if (mutationName === 'jobs:unsaveJob') {
      const savedIds = getLocalStorage('atlas_saved_job_ids', [])
      const next = savedIds.filter((id: string) => id !== args.jobId)
      setLocalStorage('atlas_saved_job_ids', next)
    } else if (mutationName === 'applications:save') {
      const apps = getLocalStorage('atlas_applications', [])
      const filtered = apps.filter((a: any) => a.jobId !== args.jobId)
      const newApp = {
        id: args.id ?? `app-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        userId: args.userId ?? 'mock-user-123',
        jobId: args.jobId,
        status: args.status ?? 'applied',
        appliedAt: args.appliedAt ?? Date.now(),
        coverLetter: args.coverLetter,
        questionAnswers: args.questionAnswers
      }
      const next = [...filtered, newApp]
      setLocalStorage('atlas_applications', next)
      return newApp
    } else if (mutationName === 'applications:updateStatus') {
      const apps = getLocalStorage('atlas_applications', [])
      const next = apps.map((app: any) => 
        app.id === args.id ? { ...app, status: args.status } : app
      )
      setLocalStorage('atlas_applications', next)
    } else if (mutationName === 'resumes:save') {
      setLocalStorage('atlas_active_resume', {
        fileName: args.fileName,
        rawText: args.rawText,
        parsedProfile: args.parsedProfile,
        isActive: args.isActive
      })
    }
    return { success: true }
  }
}
