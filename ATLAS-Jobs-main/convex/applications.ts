import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getAll = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) return [];

    const apps = await ctx.db
      .query("applications")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    const activeApps = apps.filter((a) => a.deletedAt === undefined);

    const results = [];
    for (const app of activeApps) {
      const job = await ctx.db.get(app.jobId);
      if (job) {
        // Resolve company if available
        let companyObj = null;
        if (job.companyId) {
          companyObj = await ctx.db.get(job.companyId);
        }
        results.push({
          id: app._id,
          status: app.status,
          appliedAt: app.appliedAt,
          job: {
            title: job.title,
            applyUrl: job.url,
            company: {
              name: job.company,
              logoUrl: companyObj?.logoUrl,
            }
          }
        });
      }
    }
    return results;
  },
});

export const getJobIds = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) return [];

    const apps = await ctx.db
      .query("applications")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    return apps
      .filter((a) => a.deletedAt === undefined)
      .map((a) => a.jobId);
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("applications"),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
    });
    return args.id;
  },
});

export const save = mutation({
  args: {
    userId: v.string(),
    jobId: v.id("jobs"),
    status: v.string(), // "applied", "viewed", "interview", "offered", "rejected"
    coverLetter: v.optional(v.string()),
    appliedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) {
      throw new Error("User not found");
    }

    // Check if application already exists for this job
    const existing = await ctx.db
      .query("applications")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .filter((q) => q.eq(q.field("jobId"), args.jobId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: args.status,
        deletedAt: undefined,
        appliedAt: args.appliedAt,
      });
      return existing._id;
    }

    const appId = await ctx.db.insert("applications", {
      userId: user._id,
      jobId: args.jobId,
      status: args.status,
      coverLetter: args.coverLetter,
      appliedAt: args.appliedAt,
    });
    return appId;
  },
});
