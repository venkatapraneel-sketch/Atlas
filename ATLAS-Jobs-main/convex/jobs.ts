import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getMatchResults = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    // Phase 1 stub returning placeholder empty array
    return [];
  },
});

export const getSavedIds = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    // Phase 1 stub returning placeholder empty array
    return [];
  },
});

export const saveJob = mutation({
  args: {
    userId: v.string(),
    jobId: v.any(),
  },
  handler: async (ctx, args) => {
    return null;
  },
});

export const unsaveJob = mutation({
  args: {
    userId: v.string(),
    jobId: v.any(),
  },
  handler: async (ctx, args) => {
    return null;
  },
});
