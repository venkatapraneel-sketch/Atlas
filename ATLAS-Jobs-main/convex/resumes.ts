import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: {
    clerkId: v.string(),
    fileName: v.string(),
    fileStorageId: v.string(),
    fileFormat: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) {
      throw new Error("User not found");
    }

    // Soft-delete any existing active resumes for this user
    const existing = await ctx.db
      .query("resumes")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .filter((q) => q.eq(q.field("deletedAt"), undefined))
      .collect();

    for (const res of existing) {
      await ctx.db.patch(res._id, {
        deletedAt: Date.now(),
      });
    }

    // Insert the new processing resume draft
    const resumeId = await ctx.db.insert("resumes", {
      userId: user._id,
      fileName: args.fileName,
      rawText: "",
      fileStorageId: args.fileStorageId,
      isTailored: false,
      status: "processing",
      fileFormat: args.fileFormat,
      createdAt: Date.now(),
    });

    return resumeId;
  },
});

export const get = query({
  args: { resumeId: v.id("resumes") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.resumeId);
  },
});

export const deleteResume = mutation({
  args: { resumeId: v.id("resumes") },
  handler: async (ctx, args) => {
    const resume = await ctx.db.get(args.resumeId);
    if (!resume) return;

    await ctx.db.patch(args.resumeId, {
      deletedAt: Date.now(),
    });

    // Also soft delete candidate profile associated with this resume
    const profile = await ctx.db
      .query("candidate_profiles")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();

    if (profile) {
      await ctx.db.delete(profile._id); // Hard delete profile since it has no deletedAt field in schema
    }
  },
});

// Stubs to preserve compatibility if needed during compilation
export const save = mutation({
  args: {
    userId: v.string(),
    fileName: v.string(),
    rawText: v.string(),
    parsedProfile: v.any(),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    return null;
  },
});

export const getDownloadUrl = query({
  args: { storageId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("resumes").collect();
  },
});

