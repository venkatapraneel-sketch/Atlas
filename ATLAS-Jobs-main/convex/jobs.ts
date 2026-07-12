import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Helper to compute deterministic canonical group key signature
export function getGroupKey(job: {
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

// Helper to update canonical group's active status and representative
export async function updateGroupActiveStatus(ctx: any, groupId: any) {
  const group = await ctx.db.get(groupId);
  if (!group) return;

  const groupJobs = await ctx.db
    .query("jobs")
    .withIndex("by_canonicalGroupId", (q: any) => q.eq("canonicalGroupId", groupId))
    .collect();

  const activeJobs = groupJobs.filter((j: any) => j.active);
  const isGroupActive = activeJobs.length > 0;

  let newRepJobId = group.representativeJobId;
  if (isGroupActive) {
    const currentRep = await ctx.db.get(group.representativeJobId);
    if (!currentRep || !currentRep.active) {
      newRepJobId = activeJobs[0]._id;
    }
  } else if (groupJobs.length > 0) {
    groupJobs.sort((a: any, b: any) => (b.datePosted || 0) - (a.datePosted || 0));
    newRepJobId = groupJobs[0]._id;
  }

  await ctx.db.patch(groupId, {
    representativeJobId: newRepJobId,
    active: isGroupActive,
    updatedAt: Date.now(),
  });
}

// Helper to resolve or create canonical group for a job
export async function resolveCanonicalGroup(ctx: any, jobId: any, jobData: {
  company: string;
  title: string;
  location: string;
  employmentType?: string;
  remoteStatus?: string;
  companyId?: any;
  active: boolean;
}) {
  const groupId = getGroupKey(jobData);

  const group = await ctx.db
    .query("canonical_groups")
    .withIndex("by_groupId", (q: any) => q.eq("groupId", groupId))
    .unique();

  if (group) {
    const repJob = await ctx.db.get(group.representativeJobId);
    let newRepJobId = group.representativeJobId;
    if (!repJob || (!repJob.active && jobData.active)) {
      newRepJobId = jobId;
    }

    await ctx.db.patch(group._id, {
      representativeJobId: newRepJobId,
      active: group.active || jobData.active,
      updatedAt: Date.now(),
    });
    return group._id;
  } else {
    const newGroupId = await ctx.db.insert("canonical_groups", {
      groupId,
      company: jobData.company,
      title: jobData.title,
      location: jobData.location,
      employmentType: jobData.employmentType || "",
      remoteStatus: jobData.remoteStatus || "",
      companyId: jobData.companyId,
      representativeJobId: jobId,
      active: jobData.active,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return newGroupId;
  }
}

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
    description: v.optional(v.string()),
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
    companyId: v.optional(v.id("companies")),
    requiredSkills: v.optional(v.array(v.string())),
    preferredSkills: v.optional(v.array(v.string())),
    experienceYearsRequired: v.optional(v.number()),
    educationRequired: v.optional(v.string()),
    sponsorsVisa: v.optional(v.boolean()),    // true=sponsors, false=no sponsor, null=unknown
  },
  handler: async (ctx, args) => {
    const { description, ...rest } = args;
    const jobId = await ctx.db.insert("jobs", {
      ...rest,
      description: "", // Keep it empty in the main table to save bytes
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    // Write description to separate job_descriptions table
    if (description) {
      await ctx.db.insert("job_descriptions", {
        jobId,
        description,
      });
    }

    // Resolve canonical group
    const canonicalGroupId = await resolveCanonicalGroup(ctx, jobId, {
      company: args.company,
      title: args.title,
      location: args.location,
      employmentType: args.employmentType,
      remoteStatus: args.remoteStatus,
      companyId: args.companyId,
      active: args.active,
    });

    await ctx.db.patch(jobId, { canonicalGroupId });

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
    sponsorsVisa: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const oldJob = await ctx.db.get(args.id);
    if (!oldJob) throw new Error("Job not found");

    const { id, description, ...fields } = args;
    const patchData: any = {
      ...fields,
      updatedAt: Date.now(),
    };
    if (description !== undefined) {
      patchData.description = ""; // Keep description empty in the main table
    }
    await ctx.db.patch(id, patchData);
    
    if (description !== undefined) {
      // Upsert into job_descriptions
      const existingDesc = await ctx.db
        .query("job_descriptions")
        .withIndex("by_jobId", (q) => q.eq("jobId", id))
        .unique();
      if (existingDesc) {
        await ctx.db.patch(existingDesc._id, { description });
      } else {
        await ctx.db.insert("job_descriptions", {
          jobId: id,
          description,
        });
      }
    }

    // Handle group adjustments
    const activeChanged = fields.active !== undefined && fields.active !== oldJob.active;
    const companyChanged = fields.company !== undefined && fields.company !== oldJob.company;
    const titleChanged = fields.title !== undefined && fields.title !== oldJob.title;
    const locationChanged = fields.location !== undefined && fields.location !== oldJob.location;
    const empTypeChanged = fields.employmentType !== undefined && fields.employmentType !== oldJob.employmentType;
    const remoteChanged = fields.remoteStatus !== undefined && fields.remoteStatus !== oldJob.remoteStatus;

    let canonicalGroupId = oldJob.canonicalGroupId;
    if (companyChanged || titleChanged || locationChanged || empTypeChanged || remoteChanged) {
      canonicalGroupId = await resolveCanonicalGroup(ctx, id, {
        company: fields.company ?? oldJob.company,
        title: fields.title ?? oldJob.title,
        location: fields.location ?? oldJob.location,
        employmentType: fields.employmentType ?? oldJob.employmentType,
        remoteStatus: fields.remoteStatus ?? oldJob.remoteStatus,
        companyId: fields.companyId ?? oldJob.companyId,
        active: fields.active ?? oldJob.active,
      });
      await ctx.db.patch(id, { canonicalGroupId });

      if (oldJob.canonicalGroupId) {
        await updateGroupActiveStatus(ctx, oldJob.canonicalGroupId);
      }
    } else if (activeChanged && oldJob.canonicalGroupId) {
      await updateGroupActiveStatus(ctx, oldJob.canonicalGroupId);
    }

    // Invalidate matches for this job (and its representative group if applicable)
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

// Bulk upsert jobs with deterministic change detection and grouping
export const upsertBulk = mutation({
  args: {
    jobs: v.array(
      v.object({
        id: v.optional(v.id("jobs")),
        externalId: v.string(),
        source: v.string(),
        title: v.string(),
        company: v.string(),
        location: v.string(),
        url: v.string(),
        active: v.boolean(),
        description: v.optional(v.string()),
        terms: v.array(v.string()),
        atsPlatform: v.optional(v.string()),
        atsSlug: v.optional(v.string()),
        atsConfidence: v.optional(v.number()),
        datePosted: v.number(),
        remoteStatus: v.optional(v.string()),
        experienceLevel: v.optional(v.string()),
        employmentType: v.optional(v.string()),
        salary: v.optional(
          v.object({
            min: v.optional(v.number()),
            max: v.optional(v.number()),
            currency: v.optional(v.string()),
            interval: v.optional(v.string()),
          })
        ),
        companyId: v.optional(v.id("companies")),
        sponsorsVisa: v.optional(v.boolean()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];
    for (const job of args.jobs) {
      const { id, description, ...fields } = job;
      
      let jobId = id;
      let status = "skipped";
      let oldJob = null;
      let descChanged = false;
      if (id) {
        oldJob = await ctx.db.get(id);
      }

      if (id && oldJob) {
        // Compare fields for change detection
        const changedFields: any = {};
        let anyChanged = false;
        for (const key of Object.keys(fields)) {
          const val = (fields as any)[key];
          if (val !== undefined && JSON.stringify(val) !== JSON.stringify((oldJob as any)[key])) {
            changedFields[key] = val;
            anyChanged = true;
          }
        }
        
        if (description !== undefined) {
          const existingDesc = await ctx.db
            .query("job_descriptions")
            .withIndex("by_jobId", (q) => q.eq("jobId", id))
            .unique();
          const existingDescText = existingDesc ? existingDesc.description : "";
          const isExistingPlaceholder = existingDescText.startsWith("Description available on") || !existingDescText.trim();
          const isNewReal = description && !description.startsWith("Description available on") && description.length > 50;
          
          if (description !== existingDescText && (isNewReal || !isExistingPlaceholder)) {
            descChanged = true;
          }
        }
        
        if (anyChanged || descChanged) {
          await ctx.db.patch(id, {
            ...changedFields,
            updatedAt: Date.now(),
          });
          
          if (descChanged && description) {
            const existingDesc = await ctx.db
              .query("job_descriptions")
              .withIndex("by_jobId", (q) => q.eq("jobId", id))
              .unique();
            if (existingDesc) {
              await ctx.db.patch(existingDesc._id, { description });
            } else {
              await ctx.db.insert("job_descriptions", {
                jobId: id,
                description,
              });
            }
          }
          status = "updated";
        }
      } else {
        // Create new
        jobId = await ctx.db.insert("jobs", {
          ...fields,
          description: "",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        
        if (description) {
          await ctx.db.insert("job_descriptions", {
            jobId,
            description,
          });
        }
        status = "created";
      }
      
      // Update canonical group relationship
      let canonicalGroupId = oldJob?.canonicalGroupId;
      if (status === "created" || status === "updated" || !canonicalGroupId) {
        if (!jobId) {
          throw new Error("Job ID must be defined for group association");
        }
        canonicalGroupId = await resolveCanonicalGroup(ctx, jobId, {
          company: fields.company,
          title: fields.title,
          location: fields.location,
          employmentType: fields.employmentType,
          remoteStatus: fields.remoteStatus,
          companyId: fields.companyId,
          active: fields.active,
        });
        await ctx.db.patch(jobId, { canonicalGroupId });
        
        if (status === "updated" && oldJob && oldJob.canonicalGroupId && oldJob.canonicalGroupId !== canonicalGroupId) {
          await updateGroupActiveStatus(ctx, oldJob.canonicalGroupId);
        }
      }
      
      if (!canonicalGroupId) {
        throw new Error("Canonical group ID must be defined");
      }
      const groupDoc = await ctx.db.get(canonicalGroupId);
      const representativeJobId = groupDoc ? groupDoc.representativeJobId : jobId;
      const needIntel = status === "created" || (status === "updated" && !!descChanged);

      results.push({
        id: jobId,
        status,
        canonicalGroupId,
        representativeJobId,
        needIntel,
      });
    }
    return results;
  },
});

// Migration helper to group all existing jobs
export const migrateExistingGroups = mutation({
  args: {
    cursor: v.optional(v.string()),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const paginated = await ctx.db
      .query("jobs")
      .paginate({
        numItems: args.limit,
        cursor: args.cursor || null,
      });

    let migratedCount = 0;
    for (const job of paginated.page) {
      if (!job.canonicalGroupId) {
        const canonicalGroupId = await resolveCanonicalGroup(ctx, job._id, {
          company: job.company,
          title: job.title,
          location: job.location,
          employmentType: job.employmentType,
          remoteStatus: job.remoteStatus,
          companyId: job.companyId,
          active: job.active,
        });
        await ctx.db.patch(job._id, { canonicalGroupId });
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

// Get job by ID
export const get = query({
  args: { id: v.id("jobs") },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.id);
    if (!job) return null;
    const descDoc = await ctx.db
      .query("job_descriptions")
      .withIndex("by_jobId", (q) => q.eq("jobId", args.id))
      .unique();
    return {
      ...job,
      description: descDoc ? descDoc.description : "",
    };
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

// List absolutely all jobs in the database (including inactive ones)
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("jobs").collect();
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

// Bulk deduplication check
export const dedupeCheckBulk = query({
  args: {
    checks: v.array(
      v.object({
        externalId: v.string(),
        company: v.string(),
        title: v.string(),
        location: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];
    for (const check of args.checks) {
      const existingById = await ctx.db
        .query("jobs")
        .withIndex("by_externalId", (q) => q.eq("externalId", check.externalId))
        .first();

      if (existingById) {
        results.push({ externalId: check.externalId, id: existingById._id, matchType: "externalId", job: existingById });
        continue;
      }

      const existingByCompany = await ctx.db
        .query("jobs")
        .withIndex("by_company", (q) => q.eq("company", check.company))
        .filter((q) => 
          q.and(
            q.eq(q.field("title"), check.title),
            q.eq(q.field("location"), check.location)
          )
        )
        .first();

      if (existingByCompany) {
        results.push({ externalId: check.externalId, id: existingByCompany._id, matchType: "signature", job: existingByCompany });
      } else {
        results.push(null);
      }
    }
    return results;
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
    const affectedGroupIds = new Set();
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
        if (job.canonicalGroupId) {
          affectedGroupIds.add(job.canonicalGroupId);
        }
        count++;
      }
    }

    // Update affected canonical groups active status
    for (const groupId of affectedGroupIds) {
      await updateGroupActiveStatus(ctx, groupId);
    }

    return count;
  },
});

export const listAllGroups = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("canonical_groups").collect();
  },
});

export const migrateExistingDescriptions = mutation({
  args: {
    cursor: v.optional(v.string()),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const paginated = await ctx.db
      .query("jobs")
      .withIndex("by_active", (q) => q.eq("active", true))
      .paginate({
        numItems: args.limit,
        cursor: args.cursor || null,
      });
      
    let migratedCount = 0;
    for (const job of paginated.page) {
      if (job.description && job.description.length > 0) {
        const existing = await ctx.db
          .query("job_descriptions")
          .withIndex("by_jobId", (q) => q.eq("jobId", job._id))
          .unique();
        if (!existing) {
          await ctx.db.insert("job_descriptions", {
            jobId: job._id,
            description: job.description,
          });
        }
        await ctx.db.patch(job._id, {
          description: "",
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

export const checkExternalIdsBatch = query({
  args: { externalIds: v.array(v.string()) },
  handler: async (ctx, args) => {
    const existingIds: string[] = [];
    for (const extId of args.externalIds) {
      const match = await ctx.db
        .query("jobs")
        .withIndex("by_externalId", q => q.eq("externalId", extId))
        .first();
      if (match) {
        existingIds.push(extId);
      }
    }
    return { existingIds };
  }
});

export const batchInsert = mutation({
  args: {
    jobs: v.array(v.any())
  },
  handler: async (ctx, args) => {
    let inserted = 0;
    let failed = 0;
    for (const job of args.jobs) {
      try {
        const { descriptionRaw, ...jobData } = job;
        const jobId = await ctx.db.insert("jobs", {
          externalId: jobData.externalId,
          source: jobData.source,
          title: jobData.title,
          company: jobData.company,
          location: jobData.location || "Remote",
          url: jobData.url,
          active: jobData.active,
          description: "", // Keep description in separate table
          terms: jobData.terms || ["New Grad"],
          atsPlatform: jobData.atsPlatform || "other",
          atsSlug: jobData.atsSlug || "",
          atsConfidence: jobData.atsConfidence || 1.0,
          datePosted: jobData.datePosted || Date.now() / 1000,
          remoteStatus: jobData.remoteStatus || "onsite",
          employmentType: jobData.employmentType || "full_time",
          requiredSkills: jobData.requiredSkills || [],
          preferredSkills: jobData.preferredSkills || [],
          experienceYearsRequired: jobData.experienceYearsRequired || 0,
          educationRequired: jobData.educationRequired || "any",
          sponsorsVisa: jobData.sponsorsVisa || false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        if (descriptionRaw) {
          await ctx.db.insert("job_descriptions", {
            jobId,
            description: descriptionRaw,
          });
        }
        // Resolve canonical group
        const canonicalGroupId = await resolveCanonicalGroup(ctx, jobId, {
          company: jobData.company,
          title: jobData.title,
          location: jobData.location || "Remote",
          employmentType: jobData.employmentType || "full_time",
          remoteStatus: jobData.remoteStatus || "onsite",
          active: jobData.active,
        });
        await ctx.db.patch(jobId, { canonicalGroupId });
        inserted++;
      } catch (err) {
        failed++;
      }
    }
    return { inserted, failed };
  }
});


export const batchUpdate = mutation({
  args: {
    jobs: v.array(v.object({
      externalId: v.string(),
      active: v.boolean(),
      dateCloses: v.optional(v.number()),
      updatedAt: v.number(),
    }))
  },
  handler: async (ctx, args) => {
    let updated = 0;
    for (const job of args.jobs) {
      const existing = await ctx.db
        .query("jobs")
        .withIndex("by_externalId", q => q.eq("externalId", job.externalId))
        .unique();
      if (existing) {
        await ctx.db.patch(existing._id, {
          active: job.active,
          updatedAt: Date.now(),
        });
        if (existing.canonicalGroupId) {
          await updateGroupActiveStatus(ctx, existing.canonicalGroupId);
        }
        updated++;
      }
    }
    return { updated };
  }
});

export const getUnenrichedJobs = query({
  args: {
    limit: v.number(),
    minWordCount: v.number()
  },
  handler: async (ctx, args) => {
    const activeJobs = await ctx.db
      .query("jobs")
      .withIndex("by_active", q => q.eq("active", true))
      .collect();

    const unenriched = [];
    for (const job of activeJobs) {
      if (job.enriched === false || job.enriched === undefined) {
        const descDoc = await ctx.db
          .query("job_descriptions")
          .withIndex("by_jobId", q => q.eq("jobId", job._id))
          .unique();
        
        const descText = descDoc?.description || "";
        const wordCount = descText.split(/\s+/).length;
        if (wordCount >= args.minWordCount) {
          unenriched.push({
            _id: job._id,
            title: job.title,
            companyCanonicalId: job.company,
            descriptionRaw: descText
          });
          if (unenriched.length >= args.limit) {
            break;
          }
        }
      }
    }
    return unenriched;
  }
});

export const markEnrichmentFailed = mutation({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.jobId, {
      enriched: false,
      enrichmentFailed: true,
      updatedAt: Date.now(),
    });
  }
});

export const updateAfterEnrichment = mutation({
  args: {
    jobId: v.id("jobs"),
    intelligence: v.any(),
    embedding: v.array(v.number()),
    enrichedAt: v.number()
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.jobId, {
      enriched: true,
      enrichmentFailed: false,
      requiredSkills: args.intelligence.required_skills,
      preferredSkills: args.intelligence.preferred_skills,
      experienceLevel: args.intelligence.seniority_level,
      experienceYearsRequired: args.intelligence.experience_years_min,
      educationRequired: args.intelligence.education_required,
      remoteStatus: args.intelligence.remote_policy,
      sponsorsVisa: args.intelligence.visa_sponsorship,
      employmentType: args.intelligence.employment_type,
      embedding: args.embedding,
      updatedAt: Date.now(),
    });

    const existingIntel = await ctx.db
      .query("job_intelligence")
      .withIndex("by_jobId", q => q.eq("jobId", args.jobId))
      .unique();

    const formattedIntel = {
      jobId: args.jobId,
      requiredSkills: (args.intelligence.required_skills || []).map((s: string) => ({
        name: s,
        category: "technical",
        isCritical: true,
        surroundingTextSpan: ""
      })),
      preferredSkills: (args.intelligence.preferred_skills || []).map((s: string) => ({
        name: s,
        category: "technical",
        isCritical: false,
        surroundingTextSpan: ""
      })),
      educationRequirements: {
        degreeRequired: args.intelligence.education_required || "any",
        fieldOfStudy: [],
        details: ""
      },
      experienceRequirements: {
        minYears: args.intelligence.experience_years_min || 0,
        seniorityRequired: args.intelligence.seniority_level || "any",
        details: ""
      },
      legalRequirements: {
        workAuthorizationRequired: "any",
        sponsorshipAvailable: args.intelligence.visa_sponsorship || false
      },
      remotePolicy: args.intelligence.remote_policy || "onsite",
      responsibilities: [],
      createdAt: Date.now()
    };

    if (existingIntel) {
      await ctx.db.patch(existingIntel._id, formattedIntel);
    } else {
      await ctx.db.insert("job_intelligence", formattedIntel);
    }
  }
});

export const getOldActiveJobs = query({
  args: {
    olderThanTimestamp: v.number(),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const allActive = await ctx.db
      .query("jobs")
      .withIndex("by_active", q => q.eq("active", true))
      .collect();

    const thresholdMs = args.olderThanTimestamp * 1000;
    
    return allActive
      .filter(j => (j.datePosted * 1000) < thresholdMs)
      .slice(0, args.limit);
  }
});

export const getExpiredJobs = query({
  args: {
    beforeTimestamp: v.number(),
    limit: v.number()
  },
  handler: async (ctx, args) => {
    const allActive = await ctx.db
      .query("jobs")
      .withIndex("by_active", q => q.eq("active", true))
      .collect();

    const thresholdMs = args.beforeTimestamp * 1000;

    return allActive
      .filter(j => j.dateCloses !== undefined && (j.dateCloses * 1000) < thresholdMs)
      .slice(0, args.limit);
  }
});

export const archiveBatch = mutation({
  args: {
    jobIds: v.array(v.id("jobs")),
    reason: v.string()
  },
  handler: async (ctx, args) => {
    let archived = 0;
    for (const id of args.jobIds) {
      const job = await ctx.db.get(id);
      if (job && job.active) {
        await ctx.db.patch(id, {
          active: false,
          updatedAt: Date.now()
        });
        if (job.canonicalGroupId) {
          await updateGroupActiveStatus(ctx, job.canonicalGroupId);
        }
        archived++;
      }
    }
    return { archived };
  }
});



