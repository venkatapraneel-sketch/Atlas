import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const createRun = mutation({
  args: {
    cycleId: v.string(),
    startedAt: v.number(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("ingestion_runs", {
      cycleId: args.cycleId,
      status: args.status,
      startedAt: args.startedAt,
    });
    return id;
  }
});

export const completeRun = mutation({
  args: {
    runId: v.id("ingestion_runs"),
    status: v.string(),
    companiesProcessed: v.number(),
    jobsInserted: v.number(),
    errors: v.number(),
    durationMs: v.number(),
    completedAt: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.runId, {
      status: args.status,
      companiesProcessed: args.companiesProcessed,
      jobsInserted: args.jobsInserted,
      errors: args.errors,
      durationMs: args.durationMs,
      completedAt: args.completedAt,
    });
  }
});

export const getRecent = query({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    return await ctx.db
      .query("ingestion_runs")
      .withIndex("by_startedAt")
      .order("desc")
      .take(limit);
  }
});
