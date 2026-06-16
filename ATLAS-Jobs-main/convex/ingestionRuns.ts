import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Create a new ingestion run
export const create = mutation({
  args: {
    source: v.string(),
  },
  handler: async (ctx, args) => {
    // Prevent concurrency if there is already a running job
    const runningRun = await ctx.db
      .query("job_ingestion_runs")
      .withIndex("by_status", (q) => q.eq("status", "running"))
      .first();

    if (runningRun) {
      throw new Error("Ingestion run is already in progress");
    }

    const runId = await ctx.db.insert("job_ingestion_runs", {
      source: args.source,
      status: "running",
      jobsFetched: 0,
      jobsUpserted: 0,
      jobsSkipped: 0,
      startedAt: Date.now(),
    });
    return runId;
  },
});

// Update progress of an ingestion run
export const updateProgress = mutation({
  args: {
    id: v.id("job_ingestion_runs"),
    jobsFetched: v.optional(v.number()),
    jobsUpserted: v.optional(v.number()),
    jobsSkipped: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, fields);
    return id;
  },
});

// Complete an ingestion run
export const complete = mutation({
  args: {
    id: v.id("job_ingestion_runs"),
    jobsFetched: v.number(),
    jobsUpserted: v.number(),
    jobsSkipped: v.number(),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, {
      ...fields,
      status: "completed",
      completedAt: Date.now(),
    });
    return id;
  },
});

// Fail an ingestion run
export const fail = mutation({
  args: {
    id: v.id("job_ingestion_runs"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: "failed",
      error: args.error,
      completedAt: Date.now(),
    });
    return args.id;
  },
});

// Query recent ingestion runs for dashboard metrics
export const listRecent = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limitCount = args.limit ?? 20;
    return await ctx.db
      .query("job_ingestion_runs")
      .order("desc")
      .take(limitCount);
  },
});

// Query active/running ingestion run
export const getActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("job_ingestion_runs")
      .withIndex("by_status", (q) => q.eq("status", "running"))
      .first();
  },
});
