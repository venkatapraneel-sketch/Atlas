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

export const listActiveJobsWithIntelligence = query({
  args: {
    paginationOpts: v.any(),
  },
  handler: async (ctx, args) => {
    const paginatedJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .order("desc")
      .paginate(args.paginationOpts);

    const page = [];
    for (const job of paginatedJobs.page) {
      const jobIntel = await ctx.db
        .query("job_intelligence")
        .withIndex("by_jobId", (q) => q.eq("jobId", job._id))
        .unique();
      page.push({
        ...job,
        jobIntel: jobIntel || undefined,
      });
    }

    return {
      page,
      isDone: paginatedJobs.isDone,
      continueCursor: paginatedJobs.continueCursor,
    };
  },
});

export const listJobsWithMatches = query({
  args: {
    paginationOpts: v.any(),
    clerkId: v.optional(v.string()),
    remoteStatus: v.optional(v.array(v.string())),
    atsPlatform: v.optional(v.array(v.string())),
    employmentType: v.optional(v.array(v.string())),
    search: v.optional(v.string()),
    sortBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let user = null;
    if (args.clerkId) {
      const cid = args.clerkId;
      user = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", cid))
        .unique();
    }

    let hasMatches = false;
    if (user) {
      const firstMatch = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .first();
      hasMatches = firstMatch !== null;
    }

    const totalActiveJobs = 0;
    const totalMatchedJobs = 0;

    const sortBy = args.sortBy || "match";
    const searchLower = args.search ? args.search.toLowerCase() : "";

    // Helper function to resolve match details
    const getJobWithMatch = async (job: any) => {
      let match = undefined;
      if (user) {
        match = await ctx.db
          .query("job_matches")
          .withIndex("by_userId", (q) => q.eq("userId", user._id))
          .filter((q) => q.eq(q.field("jobId"), job._id))
          .first() || undefined;
      }
      return { ...job, match };
    };

    let hasMatches = totalMatchedJobs > 0;

    if (sortBy === "match" && hasMatches && user) {
      // 1. Query job_matches by userId, sorted by matchScore descending (Dream Match first)
      const q = ctx.db
        .query("job_matches")
        .withIndex("by_userId_score", (qIndex) => qIndex.eq("userId", user._id))
        .order("desc");

      const paginatedMatches = await q.paginate(args.paginationOpts);
      const page = [];

      for (const match of paginatedMatches.page) {
        const job = await ctx.db.get(match.jobId);
        if (!job || !job.active) continue;

        if (args.remoteStatus && args.remoteStatus.length > 0) {
          if (!job.remoteStatus || !args.remoteStatus.includes(job.remoteStatus)) continue;
        }

        if (args.atsPlatform && args.atsPlatform.length > 0) {
          if (!job.atsPlatform || !args.atsPlatform.includes(job.atsPlatform)) continue;
        }

        if (args.employmentType && args.employmentType.length > 0 && !args.employmentType.includes("All")) {
          let matchesType = false;
          for (const type of args.employmentType) {
            if (type === "Internship" && (job.experienceLevel === "intern" || job.employmentType === "internship")) {
              matchesType = true;
            } else if (type === "New Grad" && job.experienceLevel === "entry") {
              matchesType = true;
            } else if (type === "Full-Time" && job.employmentType === "full-time") {
              matchesType = true;
            } else if (type === "Contract" && job.employmentType === "contract") {
              matchesType = true;
            }
          }
          if (!matchesType) continue;
        }

        if (searchLower) {
          const titleMatch = job.title.toLowerCase().includes(searchLower);
          const companyMatch = job.company.toLowerCase().includes(searchLower);
          if (!titleMatch && !companyMatch) continue;
        }

        page.push({
          ...job,
          match,
        });
      }

      return {
        page,
        isDone: paginatedMatches.isDone,
        continueCursor: paginatedMatches.continueCursor,
        totalActiveJobs,
        totalMatchedJobs,
      };
    } else {
      // 2. Query jobs directly (sorted by datePosted or company)
      let q;
      if (sortBy === "company") {
        q = ctx.db
          .query("jobs")
          .withIndex("by_company")
          .order("asc");
      } else {
        // sortBy === "newest" or fallback
        q = ctx.db
          .query("jobs")
          .withIndex("by_datePosted")
          .order("desc");
      }

      // Filter active status
      q = q.filter((qFilter) => qFilter.eq(qFilter.field("active"), true));

      const paginatedJobs = await q.paginate(args.paginationOpts);
      const page = [];

      for (const job of paginatedJobs.page) {
        if (args.remoteStatus && args.remoteStatus.length > 0) {
          if (!job.remoteStatus || !args.remoteStatus.includes(job.remoteStatus)) continue;
        }

        if (args.atsPlatform && args.atsPlatform.length > 0) {
          if (!job.atsPlatform || !args.atsPlatform.includes(job.atsPlatform)) continue;
        }

        if (args.employmentType && args.employmentType.length > 0 && !args.employmentType.includes("All")) {
          let matchesType = false;
          for (const type of args.employmentType) {
            if (type === "Internship" && (job.experienceLevel === "intern" || job.employmentType === "internship")) {
              matchesType = true;
            } else if (type === "New Grad" && job.experienceLevel === "entry") {
              matchesType = true;
            } else if (type === "Full-Time" && job.employmentType === "full-time") {
              matchesType = true;
            } else if (type === "Contract" && job.employmentType === "contract") {
              matchesType = true;
            }
          }
          if (!matchesType) continue;
        }

        if (searchLower) {
          const titleMatch = job.title.toLowerCase().includes(searchLower);
          const companyMatch = job.company.toLowerCase().includes(searchLower);
          if (!titleMatch && !companyMatch) continue;
        }

        const jobWithMatch = await getJobWithMatch(job);
        page.push(jobWithMatch);
      }

      return {
        page,
        isDone: paginatedJobs.isDone,
        continueCursor: paginatedJobs.continueCursor,
        totalActiveJobs,
        totalMatchedJobs,
      };
    }
  },
});

export const upsertMatchesBulk = mutation({
  args: {
    matches: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    const ids = [];
    for (const match of args.matches) {
      const existing = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", match.userId))
        .filter((q) => q.eq(q.field("jobId"), match.jobId))
        .first();

      if (existing) {
        await ctx.db.patch(existing._id, {
          ...match,
          createdAt: Date.now(),
        });
        ids.push(existing._id);
      } else {
        const id = await ctx.db.insert("job_matches", {
          ...match,
          createdAt: Date.now(),
        });
        ids.push(id);
      }
    }
    return ids;
  },
});

export const addMatchHistoryBulk = mutation({
  args: {
    historyItems: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    const ids = [];
    for (const item of args.historyItems) {
      const id = await ctx.db.insert("match_history", {
        ...item,
        createdAt: Date.now(),
      });
      ids.push(id);
    }
    return ids;
  },
});

export const getMatchCounts = query({
  args: { clerkId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    let user = null;
    if (args.clerkId) {
      const cid = args.clerkId;
      user = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", cid))
        .unique();
    }
    const totalActiveJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect()
      .then((l) => l.length);

    let totalMatchedJobs = 0;
    if (user) {
      const allMatches = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .collect();
      totalMatchedJobs = allMatches.length;
    }

    return { totalActiveJobs, totalMatchedJobs };
  }
});



