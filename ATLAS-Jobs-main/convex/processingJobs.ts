import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
  args: {
    clerkId: v.string(),
    jobType: v.string(),
    status: v.string(),
    targetId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) {
      throw new Error("User not found");
    }

    return await ctx.db.insert("processing_jobs", {
      userId: user._id,
      jobType: args.jobType,
      status: args.status,
      targetId: args.targetId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const updateStatus = mutation({
  args: {
    jobId: v.id("processing_jobs"),
    status: v.string(),
    error: v.optional(v.string()),
    targetId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const patches: any = {
      status: args.status,
      updatedAt: Date.now(),
    };
    if (args.error !== undefined) {
      patches.error = args.error;
    }
    if (args.targetId !== undefined) {
      patches.targetId = args.targetId;
    }
    await ctx.db.patch(args.jobId, patches);
  },
});

export const status = query({
  args: { jobId: v.id("processing_jobs") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.jobId);
  },
});

export const getLatestActiveJob = query({
  args: { clerkId: v.string(), jobType: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) return null;

    // Get the latest job
    return await ctx.db
      .query("processing_jobs")
      .withIndex("by_userId_status", (q) => q.eq("userId", user._id))
      .order("desc")
      .filter((q) => q.eq(q.field("jobType"), args.jobType))
      .first();
  },
});
