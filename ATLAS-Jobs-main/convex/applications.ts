import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getAll = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    // Phase 1 stub returning placeholder empty array
    return [];
  },
});

export const getJobIds = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    // Phase 1 stub returning placeholder empty array
    return [];
  },
});

export const updateStatus = mutation({
  args: {
    id: v.any(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    return null;
  },
});

export const save = mutation({
  args: {
    jobId: v.any(),
    coverLetter: v.optional(v.string()),
    questionAnswers: v.optional(
      v.array(
        v.object({
          questionId: v.string(),
          answer: v.string(),
        })
      )
    ),
    appliedAt: v.number(),
  },
  handler: async (ctx, args) => {
    return null;
  },
});
