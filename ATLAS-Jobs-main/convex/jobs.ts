import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Create a new job
export const create = mutation({
  args: {
    externalId: v.string(),
    source: v.string(),
    title: v.string(),
    company: v.string(),
    location: v.string(),
    url: v.string(),
    active: v.boolean(),
    description: v.string(),
    terms: v.array(v.string()),
    datePosted: v.number(),
    remoteStatus: v.optional(v.string()),
    experienceLevel: v.optional(v.string()),
    employmentType: v.optional(v.string()),
    atsPlatform: v.optional(v.string()),
    atsSlug: v.optional(v.string()),
    atsConfidence: v.optional(v.number()),
    salary: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.optional(v.string()),
        interval: v.optional(v.string()),
      })
    ),
    companyId: v.optional(v.id("companies")),
    requiredSkills: v.optional(v.array(v.string())),
    preferredSkills: v.optional(v.array(v.string())),
    experienceYearsRequired: v.optional(v.number()),
    educationRequired: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const jobId = await ctx.db.insert("jobs", {
      ...args,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return jobId;
  },
});

// Update a job
export const update = mutation({
  args: {
    id: v.id("jobs"),
    active: v.optional(v.boolean()),
    title: v.optional(v.string()),
    company: v.optional(v.string()),
    location: v.optional(v.string()),
    url: v.optional(v.string()),
    description: v.optional(v.string()),
    terms: v.optional(v.array(v.string())),
    datePosted: v.optional(v.number()),
    remoteStatus: v.optional(v.string()),
    experienceLevel: v.optional(v.string()),
    employmentType: v.optional(v.string()),
    atsPlatform: v.optional(v.string()),
    atsSlug: v.optional(v.string()),
    atsConfidence: v.optional(v.number()),
    salary: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.optional(v.string()),
        interval: v.optional(v.string()),
      })
    ),
    companyId: v.optional(v.id("companies")),
    requiredSkills: v.optional(v.array(v.string())),
    preferredSkills: v.optional(v.array(v.string())),
    experienceYearsRequired: v.optional(v.number()),
    educationRequired: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, {
      ...fields,
      updatedAt: Date.now(),
    });
    // Invalidate matches for this job
    const existingMatches = await ctx.db
      .query("job_matches")
      .withIndex("by_jobId", (q) => q.eq("jobId", id))
      .collect();
    for (const match of existingMatches) {
      await ctx.db.delete(match._id);
    }
    return id;
  },
});

// Get job by ID
export const get = query({
  args: { id: v.id("jobs") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// List active jobs paginated
export const list = query({
  args: { 
    paginationOpts: v.any(), // Convex pagination options
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

// List jobs with filters (paginated)
export const listJobs = query({
  args: {
    paginationOpts: v.any(),
    remoteStatus: v.optional(v.array(v.string())),
    experienceLevel: v.optional(v.array(v.string())),
    atsPlatform: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    let q = ctx.db
      .query("jobs")
      .withIndex("by_active", (qIndex) => qIndex.eq("active", true))
      .order("desc");

    return await q
      .filter((qFilter) => {
        const conds = [];
        if (args.remoteStatus && args.remoteStatus.length > 0) {
          conds.push(
            qFilter.or(
              ...args.remoteStatus.map((status) =>
                qFilter.eq(qFilter.field("remoteStatus"), status)
              )
            )
          );
        }
        if (args.experienceLevel && args.experienceLevel.length > 0) {
          conds.push(
            qFilter.or(
              ...args.experienceLevel.map((lvl) =>
                qFilter.eq(qFilter.field("experienceLevel"), lvl)
              )
            )
          );
        }
        if (args.atsPlatform && args.atsPlatform.length > 0) {
          conds.push(
            qFilter.or(
              ...args.atsPlatform.map((plat) =>
                qFilter.eq(qFilter.field("atsPlatform"), plat)
              )
            )
          );
        }
        return conds.length > 0 ? qFilter.and(...conds) : true;
      })
      .paginate(args.paginationOpts);
  },
});

// Search and list all active jobs (non-paginated fallback or filtered helper)
export const listActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .order("desc")
      .take(150); // Limit to top 150 for display
  },
});

// List all active jobs without limit for background validation
export const listAllActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
  },
});

// Deduplication check by externalId and signature
export const dedupeCheck = query({
  args: {
    externalId: v.string(),
    company: v.string(),
    title: v.string(),
    location: v.string(),
  },
  handler: async (ctx, args) => {
    // 1. Try externalId match (index lookup)
    const existingById = await ctx.db
      .query("jobs")
      .withIndex("by_externalId", (q) => q.eq("externalId", args.externalId))
      .first();

    if (existingById) {
      return { id: existingById._id, matchType: "externalId", job: existingById };
    }

    // 2. Try signature fields match (query using by_company index)
    // Signature matching matches normalized company + title + location
    const existingByCompany = await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("company", args.company))
      .filter((q) => 
        q.and(
          q.eq(q.field("title"), args.title),
          q.eq(q.field("location"), args.location)
        )
      )
      .first();

    if (existingByCompany) {
      return { id: existingByCompany._id, matchType: "signature", job: existingByCompany };
    }

    return null;
  },
});

// Saved jobs queries and mutations
export const saveJob = mutation({
  args: {
    userId: v.string(),
    jobId: v.id("jobs"),
  },
  handler: async (ctx, args) => {
    // Resolve clerkId to user record
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) {
      throw new Error("User not found");
    }

    // Check if already saved
    const existing = await ctx.db
      .query("saved_jobs")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", user._id).eq("jobId", args.jobId))
      .unique();

    if (existing) {
      if (existing.deletedAt !== undefined) {
        // Undelete
        await ctx.db.patch(existing._id, { deletedAt: undefined });
      }
      return existing._id;
    }

    const savedJobId = await ctx.db.insert("saved_jobs", {
      userId: user._id,
      jobId: args.jobId,
      createdAt: Date.now(),
    });
    return savedJobId;
  },
});

export const unsaveJob = mutation({
  args: {
    userId: v.string(),
    jobId: v.id("jobs"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) {
      throw new Error("User not found");
    }

    const existing = await ctx.db
      .query("saved_jobs")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", user._id).eq("jobId", args.jobId))
      .unique();

    if (existing) {
      // Perform soft delete
      await ctx.db.patch(existing._id, { deletedAt: Date.now() });
    }
    return null;
  },
});

export const getSavedIds = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) return [];

    const saved = await ctx.db
      .query("saved_jobs")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Filter out soft-deleted items
    return saved
      .filter((s) => s.deletedAt === undefined)
      .map((s) => s.jobId);
  },
});

export const listSavedJobs = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) return [];

    const saved = await ctx.db
      .query("saved_jobs")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    const activeSaved = saved.filter((s) => s.deletedAt === undefined);
    
    const jobs = [];
    for (const s of activeSaved) {
      const job = await ctx.db.get(s.jobId);
      if (job && job.active) {
        jobs.push(job);
      }
    }
    return jobs;
  },
});

// For backwards compatibility with ResultsPage which queries api.jobs.getMatchResults
// We return all active jobs wrapped in a mock MatchResult structure
export const getMatchResults = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const activeJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .order("desc")
      .take(150);

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    return activeJobs.map((job, idx) => ({
      _id: job._id as any,
      userId: user?._id ?? ("" as any),
      jobId: job._id,
      matchScore: 1.0, // Hardcoded 100% fit for Phase 3 (no matching logic)
      matchingVersion: "Phase3-Ingest",
      fitReasons: ["Ingested job vacancy open for applications"],
      missingSkills: [],
      difficulty: "medium", // Standard fallback difficulty
      overallRank: idx + 1,
      job: {
        _id: job._id,
        title: job.title,
        description: job.description,
        location: job.location,
        locationType: (job.remoteStatus ?? "unknown") as any,
        applyUrl: job.url,
        company: {
          name: job.company,
          tier: 3 as any,
          atsPlatform: job.atsPlatform ?? "other",
        }
      }
    }));
  },
});

// Bulk deactivate jobs that are no longer active in the sync sources
export const deactivateClosedJobs = mutation({
  args: {
    sources: v.array(v.string()),
    activeExternalIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const activeJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();

    const activeSet = new Set(args.activeExternalIds);
    let count = 0;
    for (const job of activeJobs) {
      if (args.sources.includes(job.source) && !activeSet.has(job.externalId)) {
        await ctx.db.patch(job._id, { active: false, updatedAt: Date.now() });
        // Invalidate matches for this deactivated job
        const existingMatches = await ctx.db
          .query("job_matches")
          .withIndex("by_jobId", (q) => q.eq("jobId", job._id))
          .collect();
        for (const match of existingMatches) {
          await ctx.db.delete(match._id);
        }
        count++;
      }
    }
    return count;
  },
});

