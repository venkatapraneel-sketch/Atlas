import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getPending = query({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    return await ctx.db
      .query("discovery_queue")
      .withIndex("by_status", q => q.eq("status", "pending"))
      .take(limit);
  }
});

export const updateStatus = mutation({
  args: {
    entryId: v.id("discovery_queue"),
    status: v.string(),
    rejectionReason: v.optional(v.string()),
    validationResult: v.optional(v.any()),
    attemptCount: v.optional(v.number()),
    processedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { entryId, ...fields } = args;
    await ctx.db.patch(entryId, fields);
  }
});
