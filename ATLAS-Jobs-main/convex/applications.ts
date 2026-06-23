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
        let companyObj = null;
        if (job.companyId) {
          companyObj = await ctx.db.get(job.companyId);
        }
        results.push({
          id: app._id,
          status: app.status,
          appliedAt: app.appliedAt,
          callbackStatus: app.callbackStatus,
          callbackReceivedAt: app.callbackReceivedAt,
          matchScoreAtApply: app.matchScoreAtApply,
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
    status: v.string(),
    coverLetter: v.optional(v.string()),
    appliedAt: v.number(),
    matchScoreAtApply: v.optional(v.number()),
    resumeVersionId: v.optional(v.id("resumes")),
    tailoringChangesCount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) throw new Error("User not found");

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
        matchScoreAtApply: args.matchScoreAtApply,
        resumeVersionId: args.resumeVersionId,
        tailoringChangesCount: args.tailoringChangesCount,
      });
      return existing._id;
    }

    return await ctx.db.insert("applications", {
      userId: user._id,
      jobId: args.jobId,
      status: args.status,
      coverLetter: args.coverLetter,
      appliedAt: args.appliedAt,
      matchScoreAtApply: args.matchScoreAtApply,
      resumeVersionId: args.resumeVersionId,
      tailoringChangesCount: args.tailoringChangesCount,
    });
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// OUTCOME INTELLIGENCE — The Feedback Loop (The Moat)
// After ~14 days, ask user: "Did you hear back?" One tap records the outcome.
// Aggregate outcome data makes the matcher empirically smarter over time.
// No competitor has this because nobody built the tailoring + tracking combo.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * User reports outcome for a tracked application.
 * callbackStatus: "interview" | "rejected" | "no_response" | "waiting" | "offer"
 */
export const reportCallback = mutation({
  args: {
    applicationId: v.id("applications"),
    callbackStatus: v.string(),
    callbackReceivedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const statusMap: Record<string, string> = {
      interview: "interview",
      offer: "offered",
      rejected: "rejected",
    };
    await ctx.db.patch(args.applicationId, {
      callbackStatus: args.callbackStatus,
      callbackReceivedAt: args.callbackReceivedAt ?? Date.now(),
      reportedAt: Date.now(),
      status: statusMap[args.callbackStatus] ?? "applied",
    });
    return args.applicationId;
  },
});

/**
 * Mark that the outcome notification was sent so we don't send duplicates.
 */
export const markNotificationSent = mutation({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.applicationId, { notificationSentAt: Date.now() });
  },
});

/**
 * Get applications that need the outcome nudge:
 * - Applied 14+ days ago
 * - No callback reported yet
 * - Notification not yet sent
 * Called by the scheduler daily.
 */
export const getPendingOutcomeNotifications = query({
  args: {},
  handler: async (ctx) => {
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const apps = await ctx.db.query("applications").collect();
    return apps.filter(
      (a) =>
        a.appliedAt <= fourteenDaysAgo &&
        a.callbackStatus === undefined &&
        a.notificationSentAt === undefined &&
        a.deletedAt === undefined
    );
  },
});

/**
 * Aggregate outcome stats for a user's job search funnel.
 * Shows: interview rate, rejection rate, avg match score at apply.
 */
export const getOutcomeStats = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.userId))
      .unique();

    if (!user) return null;

    const apps = await ctx.db
      .query("applications")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    const active = apps.filter((a) => a.deletedAt === undefined);
    const reported = active.filter((a) => a.callbackStatus !== undefined);
    const interviews = reported.filter(
      (a) => a.callbackStatus === "interview" || a.callbackStatus === "offer"
    );
    const rejected = reported.filter((a) => a.callbackStatus === "rejected");
    const noResponse = reported.filter((a) => a.callbackStatus === "no_response");

    const scoredApps = active.filter((a) => a.matchScoreAtApply != null);
    const avgScore =
      scoredApps.length > 0
        ? scoredApps.reduce((s, a) => s + (a.matchScoreAtApply ?? 0), 0) / scoredApps.length
        : 0;

    return {
      totalApplications: active.length,
      reported: reported.length,
      interviewRate:
        reported.length > 0 ? (interviews.length / reported.length) * 100 : 0,
      rejectionRate:
        reported.length > 0 ? (rejected.length / reported.length) * 100 : 0,
      noResponseRate:
        reported.length > 0 ? (noResponse.length / reported.length) * 100 : 0,
      avgMatchScoreAtApply: Math.round(avgScore * 10) / 10,
    };
  },
});
