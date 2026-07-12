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
    const job = await ctx.db.get(args.jobId);
    let targetJobId = args.jobId;
    if (job && job.canonicalGroupId) {
      const group = await ctx.db.get(job.canonicalGroupId);
      if (group) {
        targetJobId = group.representativeJobId;
      }
    }

    return await ctx.db
      .query("job_intelligence")
      .withIndex("by_jobId", (q) => q.eq("jobId", targetJobId))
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
    const job = await ctx.db.get(args.jobId);
    let targetJobId = args.jobId;
    if (job && job.canonicalGroupId) {
      const group = await ctx.db.get(job.canonicalGroupId);
      if (group) {
        targetJobId = group.representativeJobId;
      }
    }

    const existing = await ctx.db
      .query("job_intelligence")
      .withIndex("by_jobId", (q) => q.eq("jobId", targetJobId))
      .unique();

    if (existing) {
      // Check if fields actually changed to prevent redundant writes
      const changedFields: any = {};
      let anyChanged = false;
      for (const key of Object.keys(args)) {
        if (key !== "jobId" && JSON.stringify((args as any)[key]) !== JSON.stringify((existing as any)[key])) {
          changedFields[key] = (args as any)[key];
          anyChanged = true;
        }
      }

      if (anyChanged) {
        await ctx.db.patch(existing._id, {
          ...changedFields,
          createdAt: Date.now(),
        });
      }
      return existing._id;
    }

    return await ctx.db.insert("job_intelligence", {
      ...args,
      jobId: targetJobId,
      createdAt: Date.now(),
    });
  },
});

export const upsertJobIntelligenceBulk = mutation({
  args: {
    intelligences: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    const ids = [];
    for (const intel of args.intelligences) {
      const job: any = await ctx.db.get(intel.jobId);
      let targetJobId = intel.jobId;
      if (job && job.canonicalGroupId) {
        const group = await ctx.db.get(job.canonicalGroupId);
        if (group) {
          targetJobId = (group as any).representativeJobId;
        }
      }

      const existing = await ctx.db
        .query("job_intelligence")
        .withIndex("by_jobId", (q) => q.eq("jobId", targetJobId))
        .unique();

      const { jobId, ...fields } = intel;

      if (existing) {
        // Change detection
        const changedFields: any = {};
        let anyChanged = false;
        for (const key of Object.keys(fields)) {
          if (JSON.stringify(fields[key]) !== JSON.stringify((existing as any)[key])) {
            changedFields[key] = fields[key];
            anyChanged = true;
          }
        }
        if (anyChanged) {
          await ctx.db.patch(existing._id, {
            ...changedFields,
            createdAt: Date.now(),
          });
        }
        ids.push(existing._id);
      } else {
        const id = await ctx.db.insert("job_intelligence", {
          ...fields,
          jobId: targetJobId,
          createdAt: Date.now(),
        });
        ids.push(id);
      }
    }
    return ids;
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// MATCH DETAILS AND HISTORY
// ──────────────────────────────────────────────────────────────────────────────

export const getMatch = query({
  args: { matchId: v.id("job_matches") },
  handler: async (ctx, args) => {
    const match = await ctx.db.get(args.matchId);
    if (!match) return null;
    const details = await ctx.db
      .query("job_match_details")
      .withIndex("by_matchId", (q) => q.eq("matchId", args.matchId))
      .unique();
    return {
      ...match,
      ...(details || {}),
    };
  },
});

export const getMatchByKeys = query({
  args: { userId: v.id("users"), jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    let targetJobId = args.jobId;
    if (job && job.canonicalGroupId) {
      const group = await ctx.db.get(job.canonicalGroupId);
      if (group) {
        targetJobId = group.representativeJobId;
      }
    }

    const match = await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("jobId"), targetJobId))
      .first();
    if (!match) return null;
    const details = await ctx.db
      .query("job_match_details")
      .withIndex("by_matchId", (q) => q.eq("matchId", match._id))
      .unique();
    return {
      ...match,
      ...(details || {}),
    };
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
    const job = await ctx.db.get(args.jobId);
    let targetJobId = args.jobId;
    if (job && job.canonicalGroupId) {
      const group = await ctx.db.get(job.canonicalGroupId);
      if (group) {
        targetJobId = group.representativeJobId;
      }
    }

    const {
      breakdown,
      skillsComparison,
      alignments,
      gapAnalysis,
      careerAlignment,
      fitExplanation,
      ...mainFields
    } = args;

    const existing = await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("jobId"), targetJobId))
      .first();

    let matchId;
    if (existing) {
      // Check if matches have actually changed to perform change detection
      const existingScore = existing.matchScore;
      const scoreChanged = existingScore !== args.matchScore;
      const profileVerChanged = existing.profileVersion !== args.profileVersion;
      const jobVerChanged = existing.jobVersion !== args.jobVersion;

      if (scoreChanged || profileVerChanged || jobVerChanged) {
        await ctx.db.patch(existing._id, {
          ...mainFields,
          jobId: targetJobId,
          breakdown: undefined,
          skillsComparison: undefined,
          alignments: undefined,
          gapAnalysis: undefined,
          careerAlignment: undefined,
          fitExplanation: undefined,
          createdAt: Date.now(),
        });
      }
      matchId = existing._id;
    } else {
      matchId = await ctx.db.insert("job_matches", {
        ...mainFields,
        jobId: targetJobId,
        createdAt: Date.now(),
      });
    }

    // Upsert details if changed
    const existingDetails = await ctx.db
      .query("job_match_details")
      .withIndex("by_matchId", (q) => q.eq("matchId", matchId))
      .unique();

    const detailsPayload = {
      userId: args.userId,
      jobId: targetJobId,
      matchId,
      breakdown,
      skillsComparison,
      alignments,
      gapAnalysis,
      careerAlignment,
      fitExplanation,
    };

    if (existingDetails) {
      // Simple change detection for details object
      const detailsChanged = JSON.stringify(existingDetails.breakdown) !== JSON.stringify(breakdown) ||
                             JSON.stringify(existingDetails.skillsComparison) !== JSON.stringify(skillsComparison) ||
                             JSON.stringify(existingDetails.alignments) !== JSON.stringify(alignments) ||
                             JSON.stringify(existingDetails.gapAnalysis) !== JSON.stringify(gapAnalysis) ||
                             JSON.stringify(existingDetails.careerAlignment) !== JSON.stringify(careerAlignment) ||
                             existingDetails.fitExplanation !== fitExplanation;
      if (detailsChanged) {
        await ctx.db.patch(existingDetails._id, detailsPayload);
      }
    } else {
      await ctx.db.insert("job_match_details", detailsPayload);
    }

    return matchId;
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

function getGroupKey(job: {
  company: string;
  title: string;
  location?: string;
  employmentType?: string;
  remoteStatus?: string;
}) {
  const normCompany = job.company
    .toLowerCase()
    .replace(/\b(inc|corp|corporation|technologies|technology|llc|co|ltd|limited|group|systems|solutions)\b/gi, "")
    .replace(/[^\w\s]/g, "")
    .trim()
    .replace(/\s+/g, " ");

  const normTitle = job.title
    .toLowerCase()
    .replace(/\s*[\(\-\[].*?(remote|hybrid|onsite|contract|full\s*time|intern|grad|united\s*states|us|usa|canada|uk|germany|india)[\)\-\]].*/gi, "")
    .replace(/[^\w\s]/g, "")
    .trim()
    .replace(/\s+/g, " ");

  const normLocation = (job.location || "").toLowerCase().trim().replace(/\s+/g, " ");
  const normEmploymentType = (job.employmentType || "").toLowerCase().trim();
  const normRemoteStatus = (job.remoteStatus || "").toLowerCase().trim();

  return `${normCompany}|${normTitle}|${normLocation}|${normEmploymentType}|${normRemoteStatus}`;
}

function compareGroupOpenings(a: any, b: any) {
  // 1. Highest Match Score
  const scoreA = a.match?.matchScore ?? -1;
  const scoreB = b.match?.matchScore ?? -1;
  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  // 2. Newest Posting
  const dateA = a.datePosted ?? 0;
  const dateB = b.datePosted ?? 0;
  if (dateB !== dateA) {
    return dateB - dateA;
  }

  // 3. Highest Salary
  const salaryA = a.salary?.max ?? a.salary?.min ?? 0;
  const salaryB = b.salary?.max ?? b.salary?.min ?? 0;
  if (salaryB !== salaryA) {
    return salaryB - salaryA;
  }

  // 4. Most Complete Description
  const descLenA = a.description?.length ?? 0;
  const descLenB = b.description?.length ?? 0;
  if (descLenB !== descLenA) {
    return descLenB - descLenA;
  }

  // 5. Verified Link
  const isHttpsA = (a.url || "").startsWith("https://") ? 1 : 0;
  const isHttpsB = (b.url || "").startsWith("https://") ? 1 : 0;
  if (isHttpsB !== isHttpsA) {
    return isHttpsB - isHttpsA;
  }

  // 6. Most Recently Updated
  const updatedA = a.updatedAt ?? a.createdAt ?? 0;
  const updatedB = b.updatedAt ?? b.createdAt ?? 0;
  return updatedB - updatedA;
}

export const listJobsWithMatches = query({
  args: {
    paginationOpts: v.any(),
    clerkId: v.optional(v.string()),
    remoteStatus: v.optional(v.array(v.string())),
    atsPlatform: v.optional(v.array(v.string())),
    employmentType: v.optional(v.array(v.string())),
    search: v.optional(v.string()),
    sortBy: v.optional(v.string()),
    sponsorsVisa: v.optional(v.boolean()),
    disciplines: v.optional(v.array(v.string())),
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

    // 1. Fetch all active jobs in bulk
    const activeJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();

    // 2. Fetch all matches for the user in bulk
    const matchesByJobId = new Map();
    if (user) {
      const matches = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .collect();
      for (const m of matches) {
        matchesByJobId.set(m.jobId, m);
      }
    }

    // Fetch active canonical groups to map groupId -> representativeJobId in memory
    const activeGroups = await ctx.db
      .query("canonical_groups")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
    const groupRepMap = new Map();
    for (const g of activeGroups) {
      groupRepMap.set(g._id, g.representativeJobId);
    }

    const sortBy = args.sortBy || "match";
    const searchLower = args.search ? args.search.toLowerCase() : "";

    // 3. Map matches to jobs using group representative jobs
    let jobsWithMatches = activeJobs.map((job) => {
      const repJobId = job.canonicalGroupId ? (groupRepMap.get(job.canonicalGroupId) || job._id) : job._id;
      return {
        ...job,
        match: matchesByJobId.get(repJobId),
      };
    });

    // 4. Apply filters in-memory
    if (args.remoteStatus && args.remoteStatus.length > 0) {
      jobsWithMatches = jobsWithMatches.filter(
        (j) => j.remoteStatus && args.remoteStatus!.includes(j.remoteStatus)
      );
    }

    if (args.atsPlatform && args.atsPlatform.length > 0) {
      jobsWithMatches = jobsWithMatches.filter(
        (j) => j.atsPlatform && args.atsPlatform!.includes(j.atsPlatform)
      );
    }

    if (args.employmentType && args.employmentType.length > 0 && !args.employmentType.includes("All")) {
      jobsWithMatches = jobsWithMatches.filter((job) => {
        let matchesType = false;
        for (const type of args.employmentType!) {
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
        return matchesType;
      });
    }

    if (args.sponsorsVisa !== undefined) {
      jobsWithMatches = jobsWithMatches.filter(
        (j) => j.sponsorsVisa === args.sponsorsVisa
      );
    }

    if (args.disciplines && args.disciplines.length > 0) {
      jobsWithMatches = jobsWithMatches.filter((job) => {
        let matchesDiscipline = false;
        const titleLower = job.title.toLowerCase();
        
        for (const disc of args.disciplines!) {
          if (disc === "Computer Science / Software") {
            const keywords = ["software", "developer", "computer", "data", "machine learning", "ai", "cloud", "security", "product manager", "ux", "ui", "frontend", "backend", "fullstack", "devops", "systems", "network", "web"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          } else if (disc === "Electrical Engineering") {
            const keywords = ["electrical", "hardware", "analog", "digital design", "asic", "fpga", "embedded", "firmware", "pcb", "vlsi"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          } else if (disc === "Mechanical Engineering") {
            const keywords = ["mechanical", "robotics", "mechatronics", "cad", "solidworks"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          } else if (disc === "Civil Engineering") {
            const keywords = ["civil", "structural", "construction", "geotechnical", "environmental engineering"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          } else if (disc === "Aerospace / Aeronautical") {
            const keywords = ["aerospace", "aeronautical", "aviation", "propulsion", "aerodynamic", "guidance"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          } else if (disc === "Chemical Engineering") {
            const keywords = ["chemical", "process engineer", "materials", "biomedical"];
            if (keywords.some(kw => titleLower.includes(kw))) {
              matchesDiscipline = true;
            }
          }
        }
        return matchesDiscipline;
      });
    }

    if (searchLower) {
      jobsWithMatches = jobsWithMatches.filter(
        (j) =>
          j.title.toLowerCase().includes(searchLower) ||
          j.company.toLowerCase().includes(searchLower)
      );
    }

    // 5. Group the filtered array
    const groupedJobsMap = new Map<string, typeof jobsWithMatches>();
    for (const job of jobsWithMatches) {
      const key = getGroupKey(job);
      if (!groupedJobsMap.has(key)) {
        groupedJobsMap.set(key, []);
      }
      groupedJobsMap.get(key)!.push(job);
    }

    const groupedJobs: any[] = [];
    for (const [key, openings] of groupedJobsMap.entries()) {
      // Sort openings within the group
      openings.sort(compareGroupOpenings);
      const rep = openings[0];

      // Group statistics
      let minSalary: number | undefined;
      let maxSalary: number | undefined;
      let salaryCurrency: string | undefined;
      let salaryInterval: string | undefined;
      for (const op of openings) {
        if (op.salary) {
          if (op.salary.min !== undefined) {
            minSalary = minSalary === undefined ? op.salary.min : Math.min(minSalary, op.salary.min);
          }
          if (op.salary.max !== undefined) {
            maxSalary = maxSalary === undefined ? op.salary.max : Math.max(maxSalary, op.salary.max);
          }
          if (op.salary.currency) salaryCurrency = op.salary.currency;
          if (op.salary.interval) salaryInterval = op.salary.interval;
        }
      }

      let newestPostingDate = 0;
      let oldestPostingDate = Infinity;
      for (const op of openings) {
        if (op.datePosted) {
          newestPostingDate = Math.max(newestPostingDate, op.datePosted);
          oldestPostingDate = Math.min(oldestPostingDate, op.datePosted);
        }
      }
      if (oldestPostingDate === Infinity) oldestPostingDate = newestPostingDate;

      let maxMatchScore = -1;
      for (const op of openings) {
        if (op.match?.matchScore !== undefined) {
          maxMatchScore = Math.max(maxMatchScore, op.match.matchScore);
        }
      }

      groupedJobs.push({
        ...rep,
        isGroup: true,
        groupKey: key,
        openingsCount: openings.length,
        minSalary,
        maxSalary,
        salaryCurrency,
        salaryInterval,
        newestPostingDate,
        oldestPostingDate,
        maxMatchScore: maxMatchScore >= 0 ? maxMatchScore : undefined,
        allOpenings: openings,
      });
    }

    // 6. Sort the grouped array
    if (sortBy === "match") {
      groupedJobs.sort((a, b) => {
        const scoreA = a.match?.matchScore ?? -1;
        const scoreB = b.match?.matchScore ?? -1;
        return scoreB - scoreA;
      });
    } else if (sortBy === "company") {
      groupedJobs.sort((a, b) => a.company.localeCompare(b.company));
    } else {
      // sortBy === "newest" or fallback
      groupedJobs.sort((a, b) => b.newestPostingDate - a.newestPostingDate);
    }

    // 7. Manual pagination slicing
    const numItems = args.paginationOpts.numItems || 25;
    const cursor = args.paginationOpts.cursor || null;
    const startIndex = cursor ? parseInt(cursor, 10) : 0;
    const page = groupedJobs.slice(startIndex, startIndex + numItems);
    const nextIndex = startIndex + numItems;
    const continueCursor = nextIndex < groupedJobs.length ? String(nextIndex) : "";
    const isDone = nextIndex >= groupedJobs.length;

    return {
      page,
      isDone,
      continueCursor,
      totalActiveJobs: activeJobs.length,
      totalMatchedJobs: matchesByJobId.size,
      totalCount: groupedJobs.length,
    };
  },
});

export const upsertMatchesBulk = mutation({
  args: {
    matches: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    const ids = [];
    for (const match of args.matches) {
      const job: any = await ctx.db.get(match.jobId);
      let targetJobId = match.jobId;
      if (job && job.canonicalGroupId) {
        const group = await ctx.db.get(job.canonicalGroupId);
        if (group) {
          targetJobId = (group as any).representativeJobId;
        }
      }

      const {
        breakdown,
        skillsComparison,
        alignments,
        gapAnalysis,
        careerAlignment,
        fitExplanation,
        ...mainFields
      } = match;

      const existing = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", match.userId))
        .filter((q) => q.eq(q.field("jobId"), targetJobId))
        .first();

      let matchId;
      if (existing) {
        // Change detection for main fields
        const scoreChanged = existing.matchScore !== match.matchScore;
        const profileVerChanged = existing.profileVersion !== match.profileVersion;
        const jobVerChanged = existing.jobVersion !== match.jobVersion;

        if (scoreChanged || profileVerChanged || jobVerChanged) {
          await ctx.db.patch(existing._id, {
            ...mainFields,
            jobId: targetJobId,
            breakdown: undefined,
            skillsComparison: undefined,
            alignments: undefined,
            gapAnalysis: undefined,
            careerAlignment: undefined,
            fitExplanation: undefined,
            createdAt: Date.now(),
          });
        }
        matchId = existing._id;
      } else {
        matchId = await ctx.db.insert("job_matches", {
          ...mainFields,
          jobId: targetJobId,
          createdAt: Date.now(),
        });
      }
      ids.push(matchId);

      // Upsert details if changed
      const existingDetails = await ctx.db
        .query("job_match_details")
        .withIndex("by_matchId", (q) => q.eq("matchId", matchId))
        .unique();

      const detailsPayload = {
        userId: match.userId,
        jobId: targetJobId,
        matchId,
        breakdown,
        skillsComparison,
        alignments,
        gapAnalysis,
        careerAlignment,
        fitExplanation,
      };

      if (existingDetails) {
        const detailsChanged = JSON.stringify(existingDetails.breakdown) !== JSON.stringify(breakdown) ||
                               JSON.stringify(existingDetails.skillsComparison) !== JSON.stringify(skillsComparison) ||
                               JSON.stringify(existingDetails.alignments) !== JSON.stringify(alignments) ||
                               JSON.stringify(existingDetails.gapAnalysis) !== JSON.stringify(gapAnalysis) ||
                               JSON.stringify(existingDetails.careerAlignment) !== JSON.stringify(careerAlignment) ||
                               existingDetails.fitExplanation !== fitExplanation;
        if (detailsChanged) {
          await ctx.db.patch(existingDetails._id, detailsPayload);
        }
      } else {
        await ctx.db.insert("job_match_details", detailsPayload);
      }
    }
    return ids;
  },
});

export const migrateExistingMatches = mutation({
  args: {
    cursor: v.optional(v.string()),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const paginated = await ctx.db
      .query("job_matches")
      .paginate({
        numItems: args.limit,
        cursor: args.cursor || null,
      });

    let migratedCount = 0;
    for (const match of paginated.page) {
      const hasDetails =
        match.breakdown ||
        match.skillsComparison ||
        match.alignments ||
        match.gapAnalysis ||
        match.careerAlignment ||
        match.fitExplanation;

      if (hasDetails) {
        const existing = await ctx.db
          .query("job_match_details")
          .withIndex("by_matchId", (q) => q.eq("matchId", match._id))
          .unique();

        const detailsPayload = {
          userId: match.userId,
          jobId: match.jobId,
          matchId: match._id,
          breakdown: match.breakdown,
          skillsComparison: match.skillsComparison,
          alignments: match.alignments,
          gapAnalysis: match.gapAnalysis,
          careerAlignment: match.careerAlignment,
          fitExplanation: match.fitExplanation,
        };

        if (existing) {
          await ctx.db.patch(existing._id, detailsPayload);
        } else {
          await ctx.db.insert("job_match_details", detailsPayload);
        }

        // Clear from main job_matches table
        await ctx.db.patch(match._id, {
          breakdown: undefined,
          skillsComparison: undefined,
          alignments: undefined,
          gapAnalysis: undefined,
          careerAlignment: undefined,
          fitExplanation: undefined,
        });

        migratedCount++;
      }
    }

    return {
      migratedCount,
      continueCursor: paginated.continueCursor,
      isDone: paginated.isDone,
    };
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

export const deactivateForJobIds = mutation({
  args: { jobIds: v.array(v.id("jobs")) },
  handler: async (ctx, args) => {
    let count = 0;
    for (const jobId of args.jobIds) {
      const matches = await ctx.db
        .query("job_matches")
        .withIndex("by_jobId", q => q.eq("jobId", jobId))
        .collect();
      for (const match of matches) {
        await ctx.db.delete(match._id);
        count++;
      }
    }
    return count;
  }
});




