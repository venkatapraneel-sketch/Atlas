export type AppStatus = 'applied' | 'viewed' | 'interview' | 'offered' | 'rejected'

export type Tier = 1 | 2 | 3 | 4 | 5

export type LocationType = 'remote' | 'hybrid' | 'onsite' | 'unknown'

export type Difficulty = 'easy' | 'medium' | 'hard' | 'very_hard'

export interface Company {
  name: string
  slug: string
  tier: Tier
  atsPlatform: string
}

export interface Job {
  id: string
  title: string
  description: string
  location?: string
  locationType: LocationType
  applyUrl: string
  externalId: string
  company: Company
}

export interface MatchResult {
  id: string
  jobId: string
  matchScore: number
  difficulty: Difficulty
  overallRank: number
  fitReasons: string[]
  missingSkills: string[]
  job: Job
}

export interface Application {
  id: string
  userId: string
  jobId: string
  status: AppStatus
  appliedAt: number
  coverLetter?: string
  questionAnswers?: { questionId: string, answer: string }[]
  job?: Job
}

export interface ParsedProfile {
  summary: string
  experienceYears: number
  skills: {
    programmingLanguages: string[]
    frameworks: string[]
    tools: string[]
    cloud: string[]
  }
  projects: {
    name: string
    description: string
    technologies: string[]
  }[]
  education: {
    degree: string
    field: string
    institution: string
    endYear?: string | number
  }[]
}

export interface ApplicationQuestion {
  id: string
  question: string
  answer: string
  required?: boolean
}
