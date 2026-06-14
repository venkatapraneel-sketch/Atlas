import type { ParsedProfile, ApplicationQuestion } from './types'

// Mock processing delay helper
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export async function uploadResume(file: File, token: string): Promise<{ raw_text?: string; profile: ParsedProfile }> {
  await delay(2500) // Simulate upload & parse time

  const mockProfile: ParsedProfile = {
    summary: "Experienced Software Engineer with a passion for crafting premium, performance-optimized user interfaces. Expert in React, Next.js, and TypeScript, with a proven track record of implementing high-fidelity designs, micro-animations (GSAP, Framer Motion), and local-first data systems. Experienced in collaborating with cross-functional product teams to deliver state-of-the-art developer tools and scalable Web applications.",
    experienceYears: 5,
    skills: {
      programmingLanguages: ["TypeScript", "JavaScript", "Python", "Rust", "HTML/CSS"],
      frameworks: ["React", "Next.js", "Vue.js", "Node.js", "Express"],
      tools: ["Git", "Webpack", "Vite", "ESLint", "Figma"],
      cloud: ["AWS", "Vercel", "Convex", "Supabase", "Docker"]
    },
    projects: [
      {
        name: "Interactive Data Visualizer",
        description: "Created a real-time WebGL particle connection scene displaying telemetry logs with 60fps animations.",
        technologies: ["React", "Three.js", "GSAP"]
      },
      {
        name: "Collaborative Kanban Planner",
        description: "Built a local-first workspace manager featuring offline caching, Clerk authentication, and custom drag-and-drop mechanics.",
        technologies: ["Next.js", "TailwindCSS", "Convex"]
      }
    ],
    education: [
      {
        degree: "Bachelor of Science",
        field: "Computer Science",
        institution: "University of Technology",
        endYear: 2024
      }
    ]
  }

  return {
    raw_text: "Resume text content extracted from PDF file...",
    profile: mockProfile
  }
}

export async function runMatching(token: string): Promise<any> {
  await delay(1500)
  return { success: true }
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
  await delay(1800) // Simulate AI tailoring cover letter

  const customizedCoverLetter = `Dear Hiring Team at ${args.companyName},

I am writing to express my enthusiastic interest in the ${args.jobTitle} role. Having reviewed the job description, I am highly impressed by the scope of technical challenges your team is addressing, particularly in optimizing modern frontend systems.

With 5 years of professional software engineering experience specializing in React, Next.js, and TypeScript, I have consistently focused on building sleek, accessible interfaces and highly responsive dashboards. In my previous work, I implemented fluid micro-interactions and complex component layouts that significantly elevated user retention. 

I am particularly excited about ${args.companyName}'s culture of technical excellence. I am confident that my experience with state-of-the-art developer utilities, combined with my attention to visual polish and design fidelity, aligns perfectly with the standards of your engineering organization.

Thank you for your time and consideration. I look forward to the opportunity to discuss how my skill set can support your team.

Warm regards,
Alex Mercer`

  const mockQuestions: ApplicationQuestion[] = [
    {
      id: "q-1",
      question: `Why do you want to work at ${args.companyName}?`,
      answer: "",
      required: true
    },
    {
      id: "q-2",
      question: "How many years of professional React experience do you have?",
      answer: "5 years",
      required: true
    },
    {
      id: "q-3",
      question: "Please provide a link to your portfolio or GitHub profile.",
      answer: "https://github.com/alexmercer",
      required: false
    }
  ]

  return {
    questions: mockQuestions,
    coverLetter: customizedCoverLetter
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
  await delay(2000) // Simulate ATS submission network call
  return { success: true }
}
