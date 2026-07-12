import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const deactivateForJobIds = mutation({
  args: {
    jobIds: v.array(v.id("jobs")),
  },
  handler: async (ctx, { jobIds }) => {
    const now = Date.now();
    let deactivated = 0;

    for (const jobId of jobIds) {
      const matches = await ctx.db
        .query("job_matches")
        .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
        .collect();

      for (const match of matches) {
        await ctx.db.patch(match._id, {
          active: false,
          deactivatedAt: now,
          deactivationReason: "job_archived",
        });
        deactivated++;
      }
    }

    return { deactivated };
  }
});
