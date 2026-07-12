import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const batchUpdate = mutation({
  args: {
    updates: v.array(v.object({
      sourceId: v.string(),
      sourceType: v.string(),
      sourceName: v.string(),
      status: v.string(),
      responseTimeMs: v.optional(v.number()),
      lastCheckedAt: v.number(),
      lastSuccessAt: v.optional(v.number()),
      consecutiveFailures: v.number(),
      lastFailureMessage: v.optional(v.string()),
    })),
  },
  handler: async (ctx, { updates }) => {
    for (const update of updates) {
      const { responseTimeMs, ...rest } = update;
      const dbUpdate = {
        ...rest,
        averageLatencyMs: responseTimeMs,
      };

      const existing = await ctx.db
        .query("source_health")
        .withIndex("by_sourceId",
          q => q.eq("sourceId", update.sourceId)
        )
        .first();

      if (existing) {
        await ctx.db.patch(existing._id, {
          ...dbUpdate,
          consecutiveFailures: (
            update.status === "healthy"
              ? 0
              : (existing.consecutiveFailures || 0) + 1
          ),
          updatedAt: Date.now(),
        });
      } else {
        await ctx.db.insert("source_health", {
          ...dbUpdate,
          jobsDeliveredToday: 0,
          jobsDeliveredLast7Days: 0,
          jobsDeliveredLast30Days: 0,
          updatedAt: Date.now(),
        });
      }
    }
  }
});

export const getSummary = query({
  handler: async (ctx) => {
    const allSources = await ctx.db
      .query("source_health")
      .collect();

    const healthy = allSources.filter(
      s => s.status === "healthy"
    );
    const degraded = allSources.filter(
      s => s.status === "degraded"
    );
    const down = allSources.filter(
      s => s.status === "down"
    );

    return {
      total: allSources.length,
      healthy: healthy.length,
      degraded: degraded.length,
      down: down.length,
      sources: allSources.map(s => ({
        sourceId: s.sourceId,
        sourceName: s.sourceName,
        status: s.status,
        responseTimeMs: s.averageLatencyMs,
        consecutiveFailures: s.consecutiveFailures,
        lastCheckedAt: s.lastCheckedAt,
        jobsDeliveredToday: s.jobsDeliveredToday,
      }))
    };
  }
});
