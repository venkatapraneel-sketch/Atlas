import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    createdAt: v.number(),
  })
  .index("by_clerkId", ["clerkId"])
  .index("by_email", ["email"]),

  resumes: defineTable({
    userId: v.id("users"),
    fileName: v.string(),
    rawText: v.string(),
    fileStorageId: v.string(),
    isTailored: v.boolean(),
    jobId: v.optional(v.id("jobs")),
    status: v.string(), // "processing", "unverified", "verified", "failed"
    fileFormat: v.string(), // "pdf", "docx"
    deletedAt: v.optional(v.number()), // Soft delete support
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_status", ["status"]),

  candidate_profiles: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    summary: v.string(),
    experienceYears: v.number(),
    skills: v.array(
      v.object({
        category: v.string(),
        skills: v.array(v.string()),
      })
    ),
    education: v.array(
      v.object({
        institution: v.string(),
        degree: v.string(),
        fieldOfStudy: v.string(),
        years: v.string(),
        gpa: v.optional(v.string()),
      })
    ),
    projects: v.array(
      v.object({
        name: v.string(),
        description: v.array(v.string()),
        technologies: v.array(v.string()),
        url: v.optional(v.string()),
      })
    ),
    leadership: v.optional(
      v.array(
        v.object({
          organization: v.string(),
          role: v.string(),
          years: v.string(),
          description: v.array(v.string()),
        })
      )
    ),
    certifications: v.optional(
      v.array(
        v.object({
          name: v.string(),
          issuer: v.string(),
          date: v.optional(v.string()),
          credentialId: v.optional(v.string()),
        })
      )
    ),
    links: v.optional(
      v.array(
        v.object({
          label: v.string(),
          url: v.string(),
        })
      )
    ),
    githubUrl: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    portfolioUrl: v.optional(v.string()),
    leetcodeUrl: v.optional(v.string()),
    otherLinks: v.optional(
      v.array(
        v.object({
          label: v.string(),
          url: v.string(),
        })
      )
    ),
    status: v.string(), // "unverified", "verified"
    metadata: v.object({
      parserVersion: v.string(),
      extractedAt: v.number(),
      confidenceScore: v.number(),
    }),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_resumeId", ["resumeId"]),

  jobs: defineTable({
    externalId: v.string(),
    source: v.string(), // "Simplify"
    title: v.string(),
    company: v.string(),
    location: v.string(),
    url: v.string(),
    active: v.boolean(),
    description: v.string(),
    embedding: v.array(v.number()), // 384-dimensional vector
    terms: v.array(v.string()), // ["Summer 2026", "Fall 2025"]
    atsPlatform: v.optional(v.string()), // "greenhouse", "lever", "ashby"
    atsSlug: v.optional(v.string()),
    atsConfidence: v.optional(v.number()), // URL parser confidence (0.0 to 1.0)
    datePosted: v.number(),
  })
  .index("by_externalId", ["externalId"])
  .index("by_active", ["active"]),

  job_matches: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    matchingVersion: v.string(), // e.g. "v1.0" for algorithm tracking
    fitReasons: v.array(v.string()),
    missingSkills: v.array(v.string()),
    difficulty: v.string(), // "easy", "medium", "hard", "very_hard"
    tailoredResumeId: v.optional(v.id("resumes")),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_score", ["userId", "matchScore"]),

  saved_jobs: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    deletedAt: v.optional(v.number()), // Soft delete support
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  applications: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    status: v.string(), // "applied", "viewed", "interview", "offered", "rejected"
    coverLetter: v.optional(v.string()),
    deletedAt: v.optional(v.number()), // Soft delete support
    appliedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_status", ["userId", "status"]),

  processing_jobs: defineTable({
    userId: v.id("users"),
    jobType: v.string(), // e.g. "resume_parse"
    status: v.string(), // "pending", "processing", "completed", "failed"
    error: v.optional(v.string()),
    targetId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_userId_status", ["userId", "status"])
  .index("by_status", ["status"]),
});
