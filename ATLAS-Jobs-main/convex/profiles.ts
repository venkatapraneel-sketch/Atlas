import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const createDraft = mutation({
  args: {
    resumeId: v.id("resumes"),
    profile: v.any(),
    rawText: v.string(),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const resume = await ctx.db.get(args.resumeId);
    if (!resume) {
      throw new Error("Resume not found");
    }

    // Update resume details
    const targetStatus = args.status === "failed" ? "failed" : "unverified";
    await ctx.db.patch(args.resumeId, {
      rawText: args.rawText,
      status: targetStatus,
    });

    if (args.status === "failed") {
      return null;
    }

    // Overwrite existing candidate profile for this resume if exists
    const existingProfile = await ctx.db
      .query("candidate_profiles")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();

    if (existingProfile) {
      await ctx.db.delete(existingProfile._id);
    }

    // Invalidate candidate intelligence and matches when profile draft is created
    const existingIntel = await ctx.db
      .query("candidate_intelligence")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();
    if (existingIntel) {
      await ctx.db.delete(existingIntel._id);
    }
    const existingMatches = await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", resume.userId))
      .collect();
    for (const match of existingMatches) {
      await ctx.db.delete(match._id);
    }

    const profile = args.profile;
    const profileId = await ctx.db.insert("candidate_profiles", {
      userId: resume.userId,
      resumeId: args.resumeId,
      summary: profile.summary || "",
      experienceYears: profile.experienceYears || 0,
      skills: profile.skills || [],
      education: profile.education || [],
      projects: profile.projects || [],
      leadership: profile.leadership || [],
      certifications: profile.certifications || [],
      githubUrl: profile.githubUrl || undefined,
      linkedinUrl: profile.linkedinUrl || undefined,
      portfolioUrl: profile.portfolioUrl || undefined,
      leetcodeUrl: profile.leetcodeUrl || undefined,
      otherLinks: profile.otherLinks || [],
      status: "unverified",
      metadata: profile.metadata || {
        parserVersion: "v1.2-hybrid",
        extractedAt: Date.now(),
        confidenceScore: 1.0,
      },
      createdAt: Date.now(),
    });

    return profileId;
  },
});

export const getDraft = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) return null;

    return await ctx.db
      .query("candidate_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .order("desc")
      .first();
  },
});

export const getVerified = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (!user) return null;

    return await ctx.db
      .query("candidate_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .filter((q) => q.eq(q.field("status"), "verified"))
      .order("desc")
      .first();
  },
});

export const updateDraft = mutation({
  args: {
    profileId: v.id("candidate_profiles"),
    summary: v.string(),
    experienceYears: v.number(),
    skills: v.any(),
    education: v.any(),
    projects: v.any(),
    leadership: v.optional(v.any()),
    certifications: v.optional(v.any()),
    githubUrl: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    portfolioUrl: v.optional(v.string()),
    leetcodeUrl: v.optional(v.string()),
    otherLinks: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const { profileId, ...fields } = args;
    await ctx.db.patch(profileId, fields);

    // Invalidate candidate intelligence and cached matches
    const profile = await ctx.db.get(profileId);
    if (profile) {
      const existingIntel = await ctx.db
        .query("candidate_intelligence")
        .withIndex("by_resumeId", (q) => q.eq("resumeId", profile.resumeId))
        .unique();
      if (existingIntel) {
        await ctx.db.delete(existingIntel._id);
      }
      const existingMatches = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", (q) => q.eq("userId", profile.userId))
        .collect();
      for (const match of existingMatches) {
        await ctx.db.delete(match._id);
      }
    }
  },
});

export const verify = mutation({
  args: {
    profileId: v.id("candidate_profiles"),
  },
  handler: async (ctx, args) => {
    const profile = await ctx.db.get(args.profileId);
    if (!profile) {
      throw new Error("Profile not found");
    }

    await ctx.db.patch(args.profileId, {
      status: "verified",
    });

    await ctx.db.patch(profile.resumeId, {
      status: "verified",
    });

    // Invalidate candidate intelligence and cached matches on verification
    const existingIntel = await ctx.db
      .query("candidate_intelligence")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", profile.resumeId))
      .unique();
    if (existingIntel) {
      await ctx.db.delete(existingIntel._id);
    }
    const existingMatches = await ctx.db
      .query("job_matches")
      .withIndex("by_userId", (q) => q.eq("userId", profile.userId))
      .collect();
    for (const match of existingMatches) {
      await ctx.db.delete(match._id);
    }
  },
});

export const getByResumeId = query({
  args: { resumeId: v.id("resumes") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("candidate_profiles")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();
  },
});

