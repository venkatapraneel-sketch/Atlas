import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Helper to resolve userId from clerkId
async function getUserIdByClerkId(ctx: any, clerkId: string) {
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) throw new Error("User not found for clerkId: " + clerkId);
  return user._id;
}

// ──────────────────────────────────────────────────────────────────────────────
// CAREER PROFILES
// ──────────────────────────────────────────────────────────────────────────────

export const getCareerProfile = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    try {
      const userId = await getUserIdByClerkId(ctx, args.clerkId);
      return await ctx.db
        .query("career_profiles")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();
    } catch {
      return null;
    }
  },
});

export const upsertCareerProfile = mutation({
  args: {
    clerkId: v.string(),
    overallCareerScore: v.number(),
    atsScore: v.number(),
    resumeQuality: v.number(),
    interviewReadiness: v.number(),
    careerHealth: v.number(),
    profileCompleteness: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("career_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    const data = {
      userId,
      overallCareerScore: args.overallCareerScore,
      atsScore: args.atsScore,
      resumeQuality: args.resumeQuality,
      interviewReadiness: args.interviewReadiness,
      careerHealth: args.careerHealth,
      profileCompleteness: args.profileCompleteness,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      return existing._id;
    }
    return await ctx.db.insert("career_profiles", data);
  },
});

export const updateOnboardingProfile = mutation({
  args: {
    clerkId: v.string(),
    journeyStage: v.string(),
    academicField: v.optional(v.string()),
    cgpa: v.optional(v.number()),
    primaryCareerGoal: v.string(),
    careerDNA: v.array(v.string()),
    targetDomains: v.array(v.string()),
    targetIndustries: v.array(v.string()),
    companyTypePreferences: v.array(v.string()),
    companySizePreferences: v.array(v.string()),
    dreamCompanies: v.array(v.string()),
    targetMarket: v.string(),
    preferredCities: v.array(v.string()),
    workStyle: v.string(),
    workAuthorization: v.string(),
    salaryExpectationInternship: v.optional(v.number()),
    salaryExpectationFulltime: v.optional(v.number()),
    searchTimeline: v.string(),
    stretchPreference: v.string(),
    skillConfidence: v.array(v.object({
      skill: v.string(),
      confidence: v.number()
    })),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("career_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    const data = {
      userId,
      journeyStage: args.journeyStage,
      academicField: args.academicField,
      cgpa: args.cgpa,
      primaryCareerGoal: args.primaryCareerGoal,
      careerDNA: args.careerDNA,
      targetDomains: args.targetDomains,
      targetIndustries: args.targetIndustries,
      companyTypePreferences: args.companyTypePreferences,
      companySizePreferences: args.companySizePreferences,
      dreamCompanies: args.dreamCompanies,
      targetMarket: args.targetMarket,
      preferredCities: args.preferredCities,
      workStyle: args.workStyle,
      workAuthorization: args.workAuthorization,
      salaryExpectationInternship: args.salaryExpectationInternship,
      salaryExpectationFulltime: args.salaryExpectationFulltime,
      searchTimeline: args.searchTimeline,
      stretchPreference: args.stretchPreference,
      skillConfidence: args.skillConfidence,
      onboardingCompletedAt: Date.now(),
      lastUpdatedAt: Date.now(),
      profileVersion: existing && existing.profileVersion ? existing.profileVersion + 1 : 1,
      overallCareerScore: existing ? existing.overallCareerScore : 0,
      atsScore: existing ? existing.atsScore : 0,
      resumeQuality: existing ? existing.resumeQuality : 0,
      interviewReadiness: existing ? existing.interviewReadiness : 0,
      careerHealth: existing ? existing.careerHealth : 0,
      profileCompleteness: existing ? existing.profileCompleteness : 100,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      
      // Invalidate existing matches
      const matches = await ctx.db
        .query("job_matches")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect();
      for (const m of matches) {
        await ctx.db.delete(m._id);
      }
      
      return existing._id;
    }
    return await ctx.db.insert("career_profiles", data);
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// RESUME VERSIONS
// ──────────────────────────────────────────────────────────────────────────────

export const listResumeVersions = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("resume_versions")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

export const createResumeVersion = mutation({
  args: {
    clerkId: v.string(),
    resumeId: v.id("resumes"),
    baseResumeId: v.id("resumes"),
    versionName: v.string(),
    createdFrom: v.string(),
    targetCompany: v.optional(v.string()),
    targetJob: v.optional(v.string()),
    optimizationHistory: v.array(
      v.object({
        field: v.string(),
        original: v.string(),
        suggested: v.string(),
        accepted: v.boolean(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    
    // If setting to active, deactivate others
    const versionId = await ctx.db.insert("resume_versions", {
      userId,
      resumeId: args.resumeId,
      baseResumeId: args.baseResumeId,
      versionName: args.versionName,
      createdFrom: args.createdFrom,
      targetCompany: args.targetCompany,
      targetJob: args.targetJob,
      optimizationHistory: args.optimizationHistory,
      createdAt: Date.now(),
      isActive: true,
    });

    const existing = await ctx.db
      .query("resume_versions")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    for (const vRef of existing) {
      if (vRef._id !== versionId && vRef.isActive) {
        await ctx.db.patch(vRef._id, { isActive: false });
      }
    }

    return versionId;
  },
});

export const getResumeVersion = query({
  args: { resumeId: v.id("resumes") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("resume_versions")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", args.resumeId))
      .unique();
  },
});

export const setActiveResumeVersion = mutation({
  args: { clerkId: v.string(), versionId: v.id("resume_versions") },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    
    const existing = await ctx.db
      .query("resume_versions")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    for (const vRef of existing) {
      const isTarget = vRef._id === args.versionId;
      if (vRef.isActive !== isTarget) {
        await ctx.db.patch(vRef._id, { isActive: isTarget });
      }
    }
  },
});

export const deleteResumeVersion = mutation({
  args: { versionId: v.id("resume_versions") },
  handler: async (ctx, args) => {
    const version = await ctx.db.get(args.versionId);
    if (!version) return;
    await ctx.db.delete(args.versionId);
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// COVER LETTERS
// ──────────────────────────────────────────────────────────────────────────────

export const listCoverLetters = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("cover_letters")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

export const getCoverLetter = query({
  args: { clerkId: v.string(), jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("cover_letters")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", userId).eq("jobId", args.jobId))
      .unique();
  },
});

export const upsertCoverLetter = mutation({
  args: {
    clerkId: v.string(),
    jobId: v.id("jobs"),
    companyId: v.optional(v.id("companies")),
    template: v.string(),
    content: v.string(),
    version: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("cover_letters")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", userId).eq("jobId", args.jobId))
      .unique();

    const data = {
      userId,
      jobId: args.jobId,
      companyId: args.companyId,
      template: args.template,
      content: args.content,
      version: args.version,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      return existing._id;
    }
    return await ctx.db.insert("cover_letters", {
      ...data,
      createdAt: Date.now(),
    });
  },
});

export const deleteCoverLetter = mutation({
  args: { id: v.id("cover_letters") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// INTERVIEW SESSIONS
// ──────────────────────────────────────────────────────────────────────────────

export const listInterviewSessions = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("interview_sessions")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

export const getInterviewSession = query({
  args: { clerkId: v.string(), jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("interview_sessions")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", userId).eq("jobId", args.jobId))
      .unique();
  },
});

export const upsertInterviewSession = mutation({
  args: {
    clerkId: v.string(),
    jobId: v.id("jobs"),
    companyId: v.optional(v.id("companies")),
    questions: v.array(
      v.object({
        id: v.string(),
        question: v.string(),
        type: v.string(),
        difficulty: v.string(),
        whyAsked: v.string(),
        idealAnswerStructure: v.string(),
        hint: v.string(),
      })
    ),
    answers: v.optional(
      v.array(
        v.object({
          questionId: v.string(),
          answerText: v.string(),
        })
      )
    ),
    feedback: v.optional(
      v.array(
        v.object({
          questionId: v.string(),
          score: v.number(),
          comments: v.string(),
          strengths: v.array(v.string()),
          weaknesses: v.array(v.string()),
        })
      )
    ),
    readinessScore: v.optional(v.number()),
    weakAreas: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("interview_sessions")
      .withIndex("by_userId_jobId", (q) => q.eq("userId", userId).eq("jobId", args.jobId))
      .unique();

    const data = {
      userId,
      jobId: args.jobId,
      companyId: args.companyId,
      questions: args.questions,
      answers: args.answers,
      feedback: args.feedback,
      readinessScore: args.readinessScore,
      weakAreas: args.weakAreas,
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      return existing._id;
    }
    return await ctx.db.insert("interview_sessions", {
      ...data,
      createdAt: Date.now(),
    });
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// CAREER RECOMMENDATIONS
// ──────────────────────────────────────────────────────────────────────────────

export const listRecommendations = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("career_recommendations")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const upsertRecommendation = mutation({
  args: {
    clerkId: v.string(),
    recommendationType: v.string(),
    priority: v.string(),
    reason: v.string(),
    confidence: v.number(),
    expectedImpact: v.string(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    
    // Check if duplicate recommendation exists (based on type and reason)
    const existing = await ctx.db
      .query("career_recommendations")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("reason"), args.reason))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        priority: args.priority,
        confidence: args.confidence,
        expectedImpact: args.expectedImpact,
        status: args.status,
      });
      return existing._id;
    }

    return await ctx.db.insert("career_recommendations", {
      userId,
      recommendationType: args.recommendationType,
      priority: args.priority,
      reason: args.reason,
      confidence: args.confidence,
      expectedImpact: args.expectedImpact,
      status: args.status,
      createdAt: Date.now(),
    });
  },
});

export const updateRecommendationStatus = mutation({
  args: { id: v.id("career_recommendations"), status: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { status: args.status });
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// CAREER ANALYTICS
// ──────────────────────────────────────────────────────────────────────────────

export const getCareerAnalytics = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    try {
      const userId = await getUserIdByClerkId(ctx, args.clerkId);
      return await ctx.db
        .query("career_analytics")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();
    } catch {
      return null;
    }
  },
});

export const upsertCareerAnalytics = mutation({
  args: {
    clerkId: v.string(),
    applications: v.number(),
    responses: v.number(),
    interviews: v.number(),
    offers: v.number(),
    acceptances: v.number(),
    resumeVersions: v.number(),
    profileGrowth: v.number(),
    skillGrowth: v.number(),
    historicalMetrics: v.array(
      v.object({
        date: v.number(),
        careerScore: v.number(),
        resumeScore: v.number(),
        applications: v.number(),
        interviews: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("career_analytics")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    const data = {
      userId,
      applications: args.applications,
      responses: args.responses,
      interviews: args.interviews,
      offers: args.offers,
      acceptances: args.acceptances,
      resumeVersions: args.resumeVersions,
      profileGrowth: args.profileGrowth,
      skillGrowth: args.skillGrowth,
      historicalMetrics: args.historicalMetrics,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, data);
      return existing._id;
    }
    return await ctx.db.insert("career_analytics", data);
  },
});

// ──────────────────────────────────────────────────────────────────────────────
// OPPORTUNITY RADAR
// ──────────────────────────────────────────────────────────────────────────────

export const listOpportunities = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    return await ctx.db
      .query("opportunity_radar")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const upsertOpportunity = mutation({
  args: {
    clerkId: v.string(),
    jobId: v.id("jobs"),
    reason: v.string(),
    scoreIncrease: v.number(),
    newSkillsUnlocked: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdByClerkId(ctx, args.clerkId);
    const existing = await ctx.db
      .query("opportunity_radar")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("jobId"), args.jobId))
      .first();

    const data = {
      userId,
      jobId: args.jobId,
      reason: args.reason,
      scoreIncrease: args.scoreIncrease,
      newSkillsUnlocked: args.newSkillsUnlocked,
      createdAt: Date.now(),
      seen: false,
      dismissed: false,
    };

    if (existing) {
      // Keep seen/dismissed flags if it exists
      await ctx.db.patch(existing._id, {
        reason: args.reason,
        scoreIncrease: args.scoreIncrease,
        newSkillsUnlocked: args.newSkillsUnlocked,
      });
      return existing._id;
    }
    return await ctx.db.insert("opportunity_radar", data);
  },
});

export const markOpportunitySeen = mutation({
  args: { id: v.id("opportunity_radar") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { seen: true });
  },
});

export const dismissOpportunity = mutation({
  args: { id: v.id("opportunity_radar") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { dismissed: true });
  },
});
