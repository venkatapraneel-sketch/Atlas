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
    source: v.string(), // "Simplify" | "DirectATS/greenhouse" | "Remotive" etc
    title: v.string(),
    company: v.string(),
    location: v.string(),
    url: v.string(),
    active: v.boolean(),
    description: v.optional(v.string()),
    embedding: v.optional(v.array(v.number())), // 384-dimensional vector (optional, unused in Phase 3)
    terms: v.array(v.string()), // ["Summer 2026", "Fall 2025"]
    atsPlatform: v.optional(v.string()), // "greenhouse", "lever", "ashby"
    atsSlug: v.optional(v.string()),
    atsConfidence: v.optional(v.number()), // URL parser confidence (0.0 to 1.0)
    datePosted: v.number(),
    
    // Normalization & Ingestion Metadata
    remoteStatus: v.optional(v.string()),   // "remote" | "hybrid" | "onsite"
    experienceLevel: v.optional(v.string()),// "intern" | "entry" | "mid" | "senior" | "lead"
    employmentType: v.optional(v.string()), // "full-time" | "part-time" | "internship" | "contract"
    salary: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.optional(v.string()),
        interval: v.optional(v.string()),
      })
    ),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),

    // Future Matching Readiness
    companyId: v.optional(v.id("companies")),
    canonicalGroupId: v.optional(v.id("canonical_groups")),
    requiredSkills: v.optional(v.array(v.string())),
    preferredSkills: v.optional(v.array(v.string())),
    experienceYearsRequired: v.optional(v.number()),
    educationRequired: v.optional(v.string()),
    sponsorsVisa: v.optional(v.boolean()),    // true=sponsors, false=no sponsor, null=unknown

    // NEW fields
    enriched: v.optional(v.boolean()),
    intelligence: v.optional(v.object({
      requiredSkills: v.array(v.string()),
      preferredSkills: v.array(v.string()),
      techStack: v.array(v.string()),
      seniorityLevel: v.optional(v.string()),
      experienceYearsMin: v.optional(v.number()),
      experienceYearsMax: v.optional(v.number()),
      educationRequired: v.optional(v.string()),
      domain: v.optional(v.string()),
      remotePolicy: v.optional(v.string()),
      visaSponsorship: v.optional(v.boolean()),
      employmentType: v.optional(v.string()),
      salaryMin: v.optional(v.number()),
      salaryMax: v.optional(v.number()),
      salaryCurrency: v.optional(v.string()),
    })),
    enrichedAt: v.optional(v.number()),
    enrichmentFailed: v.optional(v.boolean()),
    archivedAt: v.optional(v.number()),
    archiveReason: v.optional(v.string()),
    companyCanonicalId: v.optional(v.string()),
    dateCloses: v.optional(v.number()),
  })
  .index("by_externalId", ["externalId"])
  .index("by_active", ["active"])
  .index("by_company", ["company"])
  .index("by_atsPlatform", ["atsPlatform"])
  .index("by_datePosted", ["datePosted"])
  .index("by_sponsorsVisa", ["sponsorsVisa"])
  .index("by_canonicalGroupId", ["canonicalGroupId"])
  .index("by_enriched", ["enriched"])
  .index("by_active_enriched", ["active", "enriched"]),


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

    // Phase 4 Extensions
    confidence: v.optional(v.number()),
    fitExplanation: v.optional(v.string()),
    breakdown: v.optional(
      v.object({
        Skills: v.number(),
        Experience: v.number(),
        Projects: v.number(),
        Education: v.number(),
        Domain: v.number(),
        Title: v.number(),
        Location: v.number(),
        Leadership: v.number(),
        Dealbreakers: v.number(),
      })
    ),
    skillsComparison: v.optional(
      v.object({
        matched: v.array(v.string()),
        missing: v.array(v.string()),
        transferable: v.array(
          v.object({
            requiredSkill: v.string(),
            candidateSkill: v.string(),
            category: v.string(),
            transferabilityScore: v.number(),
          })
        ),
        criticalMissing: v.array(v.string()),
      })
    ),
    alignments: v.optional(
      v.object({
        education: v.object({ matched: v.boolean(), details: v.string() }),
        experience: v.object({ matched: v.boolean(), requiredYears: v.number(), actualYears: v.number(), details: v.string() }),
        projects: v.object({ relevanceScore: v.number(), details: v.string() }),
        location: v.object({ compatible: v.boolean(), candidateLocation: v.string(), jobLocation: v.string(), details: v.string() }),
      })
    ),
    gapAnalysis: v.optional(
      v.object({
        topMissingSkills: v.array(v.string()),
        topStrengths: v.array(v.string()),
        weaknesses: v.array(v.string()),
        missingCertifications: v.array(v.string()),
        experienceGaps: v.array(v.string()),
        educationGaps: v.array(v.string()),
        projectGaps: v.array(v.string()),
        careerSummary: v.string(),
      })
    ),
    careerAlignment: v.optional(
      v.array(
        v.object({
          path: v.string(),
          score: v.number(),
          reasoning: v.string(),
        })
      )
    ),
    algorithmVersion: v.optional(v.string()),
    weightsVersion: v.optional(v.string()),
    profileVersion: v.optional(v.string()),
    jobVersion: v.optional(v.string()),
    processingTimeMs: v.optional(v.number()),
    cacheStatus: v.optional(v.string()),

    // NEW fields
    active: v.optional(v.boolean()),
    deactivatedAt: v.optional(v.number()),
    deactivationReason: v.optional(v.string()),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_score", ["userId", "matchScore"])
  .index("by_userId_cache", ["userId", "profileVersion", "jobVersion", "algorithmVersion", "weightsVersion"]),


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

    // Outcome Intelligence — the moat-building feedback loop
    // After ~14 days, user reports whether they heard back
    callbackStatus: v.optional(v.string()), // "interview" | "rejected" | "no_response" | "waiting" | "offer"
    callbackReceivedAt: v.optional(v.number()), // epoch when callback happened
    reportedAt: v.optional(v.number()), // epoch when user reported outcome
    matchScoreAtApply: v.optional(v.number()), // snapshot of match score at apply time
    resumeVersionId: v.optional(v.id("resumes")), // which resume version was used
    tailoringChangesCount: v.optional(v.number()), // how many changes ATLAS made
    notificationSentAt: v.optional(v.number()), // when we sent the "did you hear back?" nudge
    interviewFeedback: v.optional(v.string()), // Interview feedback or detailed notes
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_status", ["userId", "status"])
  .index("by_callbackStatus", ["callbackStatus"])
  .index("by_notificationSent", ["notificationSentAt"]),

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

  companies: defineTable({
    name: v.string(),                       // Normalized unique company name
    website: v.optional(v.string()),        // Clean corporate portal URL
    logoUrl: v.optional(v.string()),        // Logo asset link
    industry: v.optional(v.string()),       // Corporate category tag
    description: v.optional(v.string()),    // Copied description summary
    atsPlatform: v.optional(v.string()),    // Identified ATS type
    atsSlug: v.optional(v.string()),        // Company identifier for the ATS
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),      // Optional for backwards compatibility
    
    // Legacy / Phase 1 & 2 compatibility fields
    slug: v.optional(v.string()),
    tier: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
    atsUrl: v.optional(v.string()),
  })
  .index("by_name", ["name"])
  .index("by_atsSlug", ["atsPlatform", "atsSlug"]),

  job_ingestion_runs: defineTable({
    source: v.string(),                     // Source file/API namespace
    status: v.string(),                     // "pending" | "running" | "completed" | "failed"
    jobsFetched: v.number(),                // Items retrieved in this stream
    jobsUpserted: v.number(),               // Total records committed
    jobsSkipped: v.number(),                // Total records ignored (duplicates/errors)
    error: v.optional(v.string()),          // Stack error outputs if failed
    startedAt: v.number(),                  // Run trigger epoch
    completedAt: v.optional(v.number()),    // Run completion epoch
    duration: v.optional(v.number()),
    jobsAdded: v.optional(v.number()),
    jobsUpdated: v.optional(v.number()),
    jobsArchived: v.optional(v.number()),
    jobsRemoved: v.optional(v.number()),
    duplicates: v.optional(v.number()),
    errors: v.optional(v.number()),
  })
  .index("by_status", ["status"])
  .index("by_startedAt", ["startedAt"]),

  candidate_intelligence: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    careerSummary: v.string(),
    seniorityEstimate: v.string(), // "intern" | "junior" | "mid" | "senior" | "lead"
    careerDomains: v.array(v.string()),
    specializationAreas: v.array(v.string()),
    experienceTimeline: v.object({
      totalMonths: v.number(),
      intervals: v.array(
        v.object({
          company: v.string(),
          role: v.string(),
          durationMonths: v.number(),
          isRecent: v.boolean(),
        })
      ),
      gaps: v.array(v.object({ afterCompany: v.string(), gapMonths: v.number() })),
    }),
    resumeQuality: v.object({
      score: v.number(),
      completeness: v.number(),
      experienceQuality: v.number(),
      projectQuality: v.number(),
      leadershipQuality: v.number(),
      educationQuality: v.number(),
      certificationCoverage: v.number(),
      skillsCoverage: v.number(),
      improvementFeedback: v.array(v.string()),
    }),
    canonicalSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        confidence: v.number(),
        extractionSource: v.string(),
surroundingTextSpan: v.string(),
        extractionMethod: v.string(),
      })
    ),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_resumeId", ["resumeId"]),

  job_intelligence: defineTable({
    jobId: v.id("jobs"),
    requiredSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        isCritical: v.boolean(),
        surroundingTextSpan: v.string(),
      })
    ),
    preferredSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        isCritical: v.boolean(),
        surroundingTextSpan: v.string(),
      })
    ),
    educationRequirements: v.object({
      degreeRequired: v.string(),
      fieldOfStudy: v.array(v.string()),
      details: v.string(),
    }),
    experienceRequirements: v.object({
      minYears: v.number(),
      seniorityRequired: v.string(),
      details: v.string(),
    }),
    legalRequirements: v.object({
      workAuthorizationRequired: v.string(),
      sponsorshipAvailable: v.boolean(),
    }),
    remotePolicy: v.string(),
    salaryRange: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.string(),
        interval: v.string(),
      })
    ),
    responsibilities: v.array(v.string()),
    createdAt: v.number(),
  })
  .index("by_jobId", ["jobId"]),

  match_history: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    algorithmVersion: v.string(),
    weightsVersion: v.string(),
    profileVersion: v.string(),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  match_weights: defineTable({
    userId: v.string(), // "global" | clerkId
    weights: v.object({
      requiredSkills: v.number(),
      preferredSkills: v.number(),
      experience: v.number(),
      projects: v.number(),
      education: v.number(),
      leadership: v.number(),
      certifications: v.number(),
      domainSimilarity: v.number(),
      titleSimilarity: v.number(),
      locationPreference: v.number(),
      employmentType: v.number(),
    }),
    version: v.string(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"]),

  career_profiles: defineTable({
    userId: v.id("users"),
    overallCareerScore: v.number(),
    atsScore: v.number(),
    resumeQuality: v.number(),
    interviewReadiness: v.number(),
    careerHealth: v.number(),
    profileCompleteness: v.number(),
    updatedAt: v.number(),

    // Onboarding Screen 1: Who You Are
    journeyStage: v.optional(v.string()),
    academicField: v.optional(v.string()),
    cgpa: v.optional(v.number()),
    primaryCareerGoal: v.optional(v.string()),

    // Onboarding Screen 2: What Excites You (Career DNA)
    careerDNA: v.optional(v.array(v.string())),
    targetDomains: v.optional(v.array(v.string())),
    targetIndustries: v.optional(v.array(v.string())),

    // Onboarding Screen 3: Target Companies
    companyTypePreferences: v.optional(v.array(v.string())),
    companySizePreferences: v.optional(v.array(v.string())),
    dreamCompanies: v.optional(v.array(v.string())),

    // Onboarding Screen 4: Your Situation
    targetMarket: v.optional(v.string()),
    preferredCities: v.optional(v.array(v.string())),
    workStyle: v.optional(v.string()),
    workAuthorization: v.optional(v.string()),
    salaryExpectationInternship: v.optional(v.number()),
    salaryExpectationFulltime: v.optional(v.number()),
    searchTimeline: v.optional(v.string()),

    // Onboarding Screen 5: Resume + Stretch
    stretchPreference: v.optional(v.string()),
    skillConfidence: v.optional(v.array(v.object({
      skill: v.string(),
      confidence: v.number()
    }))),

    // Metadata
    onboardingCompletedAt: v.optional(v.number()),
    lastUpdatedAt: v.optional(v.number()),
    profileVersion: v.optional(v.number()),
  })
  .index("by_userId", ["userId"]),

  resume_versions: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    baseResumeId: v.id("resumes"),
    versionName: v.string(),
    createdFrom: v.string(), // "manual_upload" | "optimized"
    targetCompany: v.optional(v.string()),
    targetJob: v.optional(v.string()),
    optimizationHistory: v.array(
      v.object({
        field: v.string(),
        original: v.string(),
        suggested: v.string(),
        accepted: v.boolean(),
      })
    ),
    createdAt: v.number(),
    isActive: v.boolean(),
  })
  .index("by_userId", ["userId"])
  .index("by_resumeId", ["resumeId"]),

  cover_letters: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    companyId: v.optional(v.id("companies")),
    template: v.string(),
    content: v.string(),
    version: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  interview_sessions: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    companyId: v.optional(v.id("companies")),
    questions: v.array(
      v.object({
        id: v.string(),
        question: v.string(),
        type: v.string(), // "behavioral" | "technical" | "resume" | "project" | "company" | "role"
        difficulty: v.string(), // "easy" | "medium" | "hard"
        whyAsked: v.string(),
        idealAnswerStructure: v.string(),
        hint: v.string(),
      })
    ),
    answers: v.optional(
      v.array(
        v.object({
          questionId: v.string(),
          answerText: v.string(),
        })
      )
    ),
    feedback: v.optional(
      v.array(
        v.object({
          questionId: v.string(),
          score: v.number(),
          comments: v.string(),
          strengths: v.array(v.string()),
          weaknesses: v.array(v.string()),
        })
      )
    ),
    readinessScore: v.optional(v.number()),
    weakAreas: v.optional(v.array(v.string())),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  career_recommendations: defineTable({
    userId: v.id("users"),
    recommendationType: v.string(), // "resume" | "skill" | "project" | "course" | "certification" | "networking" | "experience"
    priority: v.string(), // "high" | "medium" | "low"
    reason: v.string(),
    confidence: v.number(),
    expectedImpact: v.string(),
    status: v.string(), // "pending" | "completed" | "dismissed"
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_status", ["status"])
  .index("by_userId_status", ["userId", "status"]),

  career_analytics: defineTable({
    userId: v.id("users"),
    applications: v.number(),
    responses: v.number(),
    interviews: v.number(),
    offers: v.number(),
    acceptances: v.number(),
    resumeVersions: v.number(),
    profileGrowth: v.number(),
    skillGrowth: v.number(),
    historicalMetrics: v.array(
      v.object({
        date: v.number(),
        careerScore: v.number(),
        resumeScore: v.number(),
        applications: v.number(),
        interviews: v.number(),
      })
    ),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"]),

  opportunity_radar: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    reason: v.string(),
    scoreIncrease: v.number(),
    newSkillsUnlocked: v.array(v.string()),
    createdAt: v.number(),
    seen: v.boolean(),
    dismissed: v.boolean(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_seen", ["userId", "seen"]),

  company_intelligence: defineTable({
    companyId: v.id("companies"),
    canonicalName: v.string(),
    aliases: v.array(v.string()),
    officialWebsite: v.optional(v.string()),
    careersWebsite: v.optional(v.string()),
    logo: v.optional(v.string()),
    headquarters: v.optional(v.string()),
    officeLocations: v.array(v.string()),
    industry: v.optional(v.string()),
    subIndustry: v.optional(v.string()),
    companySize: v.optional(v.string()),
    foundedYear: v.optional(v.number()),
    publicPrivateStatus: v.string(), // "public" | "private"
    stockTicker: v.optional(v.string()),
    fundingStage: v.optional(v.string()),
    parentCompany: v.optional(v.string()), // Layer 1: Identity & Foundation
    description: v.optional(v.string()),
    productsServices: v.array(v.string()),
    businessDomains: v.array(v.string()),

    // Hiring Intelligence
    hiringActivity: v.string(), // "high" | "medium" | "low"
    hiringVelocity: v.number(), // openings per month
    hiringTrend: v.string(), // "increasing" | "stable" | "decreasing"
    activeOpenings: v.number(),
    hiringLocations: v.array(v.string()),
    internshipHiring: v.boolean(),
    newGradHiring: v.boolean(),
    experiencedHiring: v.boolean(),
    remoteHiring: v.boolean(),
    hybridHiring: v.boolean(),
    onsiteHiring: v.boolean(),
    historicalHiringPatterns: v.optional(v.array(v.object({ year: v.number(), openingsCount: v.number() }))),
    growthRate: v.optional(v.number()), // Layer 3: Hiring growth percentage/metric
    growthIndicator: v.optional(v.string()), // Layer 3: Hiring growth description
    remotePercentage: v.optional(v.number()), // Layer 3: Percentage of remote roles
    hybridPercentage: v.optional(v.number()), // Layer 3: Percentage of hybrid roles

    // Technology Intelligence
    technologyStack: v.object({
      languages: v.array(v.string()),
      frameworks: v.array(v.string()),
      cloudPlatforms: v.array(v.string()),
      databases: v.array(v.string()),
      developerTools: v.array(v.string()),
      aiTechnologies: v.array(v.string()),
      infrastructureTools: v.array(v.string()),
      mobileStack: v.optional(v.array(v.string())), // Layer 2: Mobile technology tags
      backendStack: v.optional(v.array(v.string())), // Layer 2: Backend technology tags
      frontendStack: v.optional(v.array(v.string())), // Layer 2: Frontend technology tags
    }),
    engineeringCulture: v.optional(v.string()), // Layer 2: Engineering culture details

    // Role Intelligence
    rolesDistribution: v.object({
      commonTitles: v.array(v.string()),
      commonDepartments: v.array(v.string()),
      engineeringRolesCount: v.number(),
      dataRolesCount: v.number(),
      aiRolesCount: v.number(),
      productRolesCount: v.number(),
      businessRolesCount: v.number(),
    }),

    // Skill Intelligence
    skillsRequested: v.array(v.object({ name: v.string(), count: v.number(), category: v.string() })),
    fastestGrowingSkills: v.array(v.string()),
    certificationsRequested: v.array(v.string()),
    educationRequirements: v.array(v.string()),
    experienceRequirements: v.array(v.string()),

    // ATS Intelligence
    atsProvider: v.optional(v.string()),
    atsPlatform: v.optional(v.string()),
    applicationUrlPatterns: v.array(v.string()),
    applicationSuccessValidation: v.optional(v.string()),
    jobFreshnessDays: v.optional(v.number()),
    resumeParsingStrictness: v.optional(v.string()), // Layer 4: strictness ("low", "moderate", "strict")
    knownApplicationFlow: v.optional(v.array(v.string())), // Layer 4: stages ["Resume", "Questionnaire", "OA", "Interviews"]

    // Interview Intelligence
    interviewStages: v.array(v.string()),
    interviewFormat: v.optional(v.string()),
    commonTechnicalTopics: v.array(v.string()),
    behavioralFocus: v.array(v.string()),
    codingExpectations: v.optional(v.string()),
    systemDesignExpectations: v.optional(v.string()),
    estimatedInterviewDifficulty: v.string(), // "easy" | "medium" | "hard"
    typicalRounds: v.optional(v.number()), // Layer 5: number of typical rounds
    codingRounds: v.optional(v.number()), // Layer 5: coding rounds
    behavioralRounds: v.optional(v.number()), // Layer 5: behavioral rounds
    systemDesignRounds: v.optional(v.number()), // Layer 5: system design rounds
    oaProvider: v.optional(v.string()), // Layer 5: HackerRank, CodeSignal, etc.
    preparationTips: v.optional(v.array(v.string())), // Layer 5: tips

    // Compensation Intelligence (Layer 6)
    compensation: v.optional(v.object({
      internSalary: v.optional(v.string()),
      newGradSalary: v.optional(v.string()),
      seniorSalary: v.optional(v.string()),
      bonus: v.optional(v.string()),
      rsus: v.optional(v.string()),
      signingBonus: v.optional(v.string()),
      locationDifferences: v.optional(v.string()),
      salarySource: v.optional(v.string()),
    })),

    // Company Health (Layer 8)
    funding: v.optional(v.string()),
    ipoStatus: v.optional(v.string()),
    valuation: v.optional(v.string()),
    revenue: v.optional(v.string()),
    layoffs: v.optional(v.string()),
    hiringFreeze: v.optional(v.boolean()),
    acquisitions: v.optional(v.array(v.string())),
    expansionPlans: v.optional(v.string()),

    // Job Quality (Layer 9)
    jobQuality: v.optional(v.object({
      overallScore: v.number(),
      remoteFlexibility: v.string(),
      salaryTransparency: v.string(),
      responseRate: v.string(),
      postingFreshness: v.string(),
      postingQuality: v.string(),
      duplicateFrequency: v.string(),
      expiredFrequency: v.string(),
      recruiterResponsiveness: v.string()
    })),

    // AI Summary (Layer 10)
    whyWorkHere: v.optional(v.array(v.string())),

    // Timeline (Layer 14)
    timeline: v.optional(v.array(v.object({
      year: v.number(),
      event: v.string()
    }))),

    // Company Analytics
    analytics: v.object({
      hiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      engineeringHiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      aiHiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      internshipFriendliness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      newGradFriendliness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      careerGrowthScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      applicationCompetitiveness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_companyId", ["companyId"])
  .index("by_canonicalName", ["canonicalName"]),

  job_descriptions: defineTable({
    jobId: v.id("jobs"),
    description: v.string(),
  })
  .index("by_jobId", ["jobId"]),

  job_match_details: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchId: v.id("job_matches"),
    breakdown: v.optional(v.any()),
    skillsComparison: v.optional(v.any()),
    alignments: v.optional(v.any()),
    gapAnalysis: v.optional(v.any()),
    careerAlignment: v.optional(v.any()),
    fitExplanation: v.optional(v.string()),
  })
  .index("by_matchId", ["matchId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  canonical_groups: defineTable({
    groupId: v.string(), // Stable signature slug
    company: v.string(),
    title: v.string(),
    location: v.string(),
    employmentType: v.string(),
    remoteStatus: v.string(),
    companyId: v.optional(v.id("companies")),
    representativeJobId: v.id("jobs"),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_groupId", ["groupId"])
  .index("by_representativeJobId", ["representativeJobId"])
  .index("by_active", ["active"]),

  ingestion_runs: defineTable({
    cycleId: v.string(),
    status: v.string(),
    companiesProcessed: v.optional(v.number()),
    jobsInserted: v.optional(v.number()),
    jobsUpdated: v.optional(v.number()),
    jobsSkipped: v.optional(v.number()),
    errors: v.optional(v.number()),
    sourceBreakdown: v.optional(v.array(v.object({
      source: v.string(),
      jobsInserted: v.number(),
      companiesProcessed: v.number(),
      errors: v.number(),
    }))),
    durationMs: v.optional(v.number()),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    notes: v.optional(v.string()),
  })
  .index("by_startedAt", ["startedAt"])
  .index("by_status", ["status"]),

  source_health: defineTable({
    sourceId: v.string(),
    sourceType: v.string(),
    sourceName: v.string(),
    status: v.string(),
    uptimePercent: v.optional(v.number()),
    successRateLast100Calls: v.optional(v.number()),
    averageLatencyMs: v.optional(v.number()),
    lastCheckedAt: v.number(),
    lastSuccessAt: v.optional(v.number()),
    lastFailureAt: v.optional(v.number()),
    lastFailureMessage: v.optional(v.string()),
    consecutiveFailures: v.number(),
    jobsDeliveredToday: v.number(),
    jobsDeliveredLast7Days: v.number(),
    jobsDeliveredLast30Days: v.number(),
    dailyQuotaUsed: v.optional(v.number()),
    dailyQuotaLimit: v.optional(v.number()),
    quotaResetAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
  .index("by_sourceType", ["sourceType"])
  .index("by_status", ["status"])
  .index("by_sourceId", ["sourceId"]),

  discovery_queue: defineTable({
    source: v.string(),
    sourceMetadata: v.optional(v.object({
      batchName: v.optional(v.string()),
      fundingRound: v.optional(v.string()),
      fundingAmount: v.optional(v.number()),
      fundingDate: v.optional(v.number()),
      vcFirm: v.optional(v.string()),
      notes: v.optional(v.string()), // Added mapping fallback
    })),
    candidateWebsite: v.string(),
    candidateName: v.string(),
    candidateCountry: v.optional(v.string()),
    candidateIndustry: v.optional(v.array(v.string())),
    status: v.string(),
    validationResult: v.optional(v.object({
      websiteAccessible: v.boolean(),
      careersPageFound: v.boolean(),
      careersPageUrl: v.optional(v.string()),
      robotsTxtAllows: v.boolean(),
      detectedAts: v.optional(v.string()),
      atsSlug: v.optional(v.string()),
      atsConfidence: v.optional(v.number()),
      jobCount: v.optional(v.number()),
      validatedAt: v.number(),
      errorMessage: v.optional(v.string()),
    })),
    attemptCount: v.number(),
    maxAttempts: v.number(),
    queuedAt: v.number(),
    processedAt: v.optional(v.number()),
    promotedAt: v.optional(v.number()),
    rejectionReason: v.optional(v.string()),
    canonicalIdAfterPromotion: v.optional(v.string()),
  })
  .index("by_status", ["status"])
  .index("by_queuedAt", ["queuedAt"])
  .index("by_candidateWebsite", ["candidateWebsite"])
  .index("by_source", ["source"]),

  company_registry: defineTable({
    canonicalId: v.string(),
    canonicalName: v.string(),
    displayName: v.string(),
    legalName: v.optional(v.string()),
    website: v.string(),
    industry: v.array(v.string()),
    companySize: v.string(),
    fundingStage: v.optional(v.string()),
    fundingTotal: v.optional(v.number()),
    founded: v.optional(v.number()),
    headquartersCountry: v.string(),
    headquartersCity: v.optional(v.string()),
    activeRegions: v.array(v.string()),
    atsConnections: v.array(v.object({
      platform: v.string(),
      slug: v.optional(v.string()),
      baseUrl: v.optional(v.string()),
      region: v.string(),
      isActive: v.boolean(),
      confidence: v.number(),
      lastVerifiedAt: v.optional(v.number()),
      lastJobFetchAt: v.optional(v.number()),
      lastJobCount: v.optional(v.number()),
      consecutiveFailures: v.number(),
      addedAt: v.number(),
      addedBy: v.string(),
    })),
    crawlPriority: v.string(),
    crawlPriorityReason: v.optional(v.string()),
    nextCrawlAt: v.number(),
    lastCrawlAt: v.optional(v.number()),
    lastSuccessfulCrawlAt: v.optional(v.number()),
    lastCrawlDurationMs: v.optional(v.number()),
    averageCrawlDurationMs: v.optional(v.number()),
    totalJobsEverFound: v.number(),
    currentActiveJobs: v.number(),
    jobsFoundLastCrawl: v.number(),
    averageJobsPerCrawl: v.optional(v.number()),
    hiringFrequency: v.optional(v.string()),
    peakHiringMonths: v.optional(v.array(v.number())),
    healthStatus: v.string(),
    successRateLast30Days: v.optional(v.number()),
    uptimeLast30Days: v.optional(v.number()),
    lastHealthCheckAt: v.optional(v.number()),
    qualityScore: v.optional(v.number()),
    qualityScoreBreakdown: v.optional(v.object({
      descriptionCompleteness: v.number(),
      freshnessScore: v.number(),
      brokenLinkRate: v.number(),
      duplicateRate: v.number(),
      salaryAvailability: v.number(),
      locationCompleteness: v.number(),
      computedAt: v.number(),
    })),
    compliance: v.object({
      robotsTxtAllows: v.boolean(),
      robotsTxtCheckedAt: v.optional(v.number()),
      tosClassification: v.string(),
      requiresAuth: v.boolean(),
      apiKeyRequired: v.boolean(),
      respectRateLimit: v.optional(v.number()),
      dataLicense: v.optional(v.string()),
      notes: v.optional(v.string()),
    }),
    discoverySource: v.string(),
    discoveredAt: v.number(),
    vcBackers: v.optional(v.array(v.string())),
    acceleratorBatch: v.optional(v.string()),
    atsMigrationHistory: v.optional(v.array(v.object({
      fromPlatform: v.string(),
      fromSlug: v.optional(v.string()),
      toPlatform: v.string(),
      toSlug: v.optional(v.string()),
      detectedAt: v.number(),
      confirmedAt: v.optional(v.number()),
      jobsMigrated: v.optional(v.number()),
    }))),
    isActive: v.boolean(),
    inactiveReason: v.optional(v.string()),
    inactiveSince: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_canonicalId", ["canonicalId"])
  .index("by_website", ["website"])
  .index("by_nextCrawlAt", ["nextCrawlAt"])
  .index("by_healthStatus", ["healthStatus"])
  .index("by_crawlPriority", ["crawlPriority"])
  .index("by_isActive", ["isActive"])
  .index("by_headquartersCountry", ["headquartersCountry"]),

  extension_contributions: defineTable({
    contributionId: v.string(),
    userId: v.id("users"),
    sourcePlatform: v.string(),
    jobExternalId: v.optional(v.string()),
    creditsAwarded: v.number(),
    isDuplicate: v.boolean(),
    processedAt: v.optional(v.number()),
    queuedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_contributionId", ["contributionId"]),
});


