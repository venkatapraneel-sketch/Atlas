import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// ──────────────────────────────────────────────────────────────────────────────
// CANDIDATE INTELLIGENCE
// ──────────────────────────────────────────────────────────────────────────────

export const getCandidateIntelligence = query({
  args: { resumeId: v.id("resumes") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("candidate_intelligence")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();
  },
});

export const getCandidateIntelligenceByUserId = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("candidate_intelligence")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();
  },
});

export const upsertCandidateIntelligence = mutation({
  args: {
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    careerSummary: v.string(),
    seniorityEstimate: v.string(),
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
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("candidate_intelligence")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        createdAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("candidate_intelligence", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// JOB INTELLIGENCE
// ──────────────────────────────────────────────────────────────────────────────

export const getJobIntelligence = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("job_intelligence")
      .withIndex("by_jobId", (q) => q.eq("jobId", args.jobId))
      .unique();
  },
});

export const upsertJobIntelligence = mutation({
  args: {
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
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("job_intelligence")
      .withIndex("by_jobId", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        createdAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("job_intelligence", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// MATCH DETAILS AND HISTORY
// ──────────────────────────────────────────────────────────────────────────────

export const getMatch = query({
  args: { matchId: v.id("job_matches") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.matchId);
  },
});

export const getMatchByKeys = query({
  args: { userId: v.id("users"), jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("jobId"), args.jobId))
      .first();
  },
});

export const listMatches = query({
  args: { userId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 50;
    return await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(limit);
  },
});

export const upsertMatch = mutation({
  args: {
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    matchingVersion: v.string(),
    fitReasons: v.array(v.string()),
    missingSkills: v.array(v.string()),
    difficulty: v.string(),
    tailoredResumeId: v.optional(v.id("resumes")),
    
    // Extensions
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
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("jobId"), args.jobId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        createdAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("job_matches", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const addMatchHistory = mutation({
  args: {
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    algorithmVersion: v.string(),
    weightsVersion: v.string(),
    profileVersion: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("match_history", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const getMatchWeights = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("match_weights")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
  },
});

export const upsertMatchWeights = mutation({
  args: {
    userId: v.string(),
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
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("match_weights")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("match_weights", {
      ...args,
      updatedAt: Date.now(),
    });
  },
});
