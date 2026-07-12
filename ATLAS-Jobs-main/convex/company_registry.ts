import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getDueCrawlsBatch = query({
  args: {
    limit: v.number(),
    cursor: v.optional(v.any()),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    // Return active companies due for crawling
    const companies = await ctx.db
      .query("company_registry")
      .withIndex("by_isActive", q => q.eq("isActive", true))
      .collect();
    
    // Filter due for crawl
    const due = companies.filter(c => c.nextCrawlAt <= args.now).slice(0, args.limit);

    return {
      companies: due,
      nextCursor: null,
    };
  }
});

export const recordCrawlResult = mutation({
  args: {
    canonicalId: v.string(),
    success: v.boolean(),
    jobsFound: v.number(),
    durationMs: v.number(),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("company_registry")
      .withIndex("by_canonicalId", q => q.eq("canonicalId", args.canonicalId))
      .unique();

    if (existing) {
      const nextCrawlInterval = 4 * 60 * 60 * 1000; // 4 hours in ms
      await ctx.db.patch(existing._id, {
        lastCrawlAt: Date.now(),
        lastSuccessfulCrawlAt: args.success ? Date.now() : existing.lastSuccessfulCrawlAt,
        lastCrawlDurationMs: args.durationMs,
        nextCrawlAt: Date.now() + nextCrawlInterval,
        updatedAt: Date.now(),
      });
    }
  }
});

export const promoteFromDiscovery = mutation({
  args: {
    discoveryId: v.id("discovery_queue"),
    validatedData: v.object({
      canonicalName: v.string(),
      website: v.string(),
      atsConnections: v.array(v.object({
        platform: v.string(),
        slug: v.optional(v.string()),
        baseUrl: v.optional(v.string()),
        region: v.string(),
        isActive: v.boolean(),
        confidence: v.number(),
        lastVerifiedAt: v.optional(v.number()),
        lastJobFetchAt: v.optional(v.number()),
        lastJobCount: v.optional(v.number()),
        consecutiveFailures: v.number(),
        addedAt: v.number(),
        addedBy: v.string(),
      })),
      industry: v.optional(v.array(v.string())),
      companySize: v.optional(v.string()),
      headquartersCountry: v.optional(v.string()),
      discoverySource: v.optional(v.string()),
    })
  },
  handler: async (ctx, args) => {
    const canonicalId = `comp_${args.discoveryId}`;
    
    // Insert to registry with all required schema fields
    await ctx.db.insert("company_registry", {
      canonicalId,
      canonicalName: args.validatedData.canonicalName,
      displayName: args.validatedData.canonicalName,
      website: args.validatedData.website,
      industry: args.validatedData.industry || [],
      companySize: args.validatedData.companySize || "unknown",
      headquartersCountry: args.validatedData.headquartersCountry || "US",
      activeRegions: ["US"],
      atsConnections: args.validatedData.atsConnections || [],
      crawlPriority: "medium",
      nextCrawlAt: Date.now(), // Immediate crawl
      totalJobsEverFound: 0,
      currentActiveJobs: 0,
      jobsFoundLastCrawl: 0,
      healthStatus: "healthy",
      compliance: {
        robotsTxtAllows: true,
        tosClassification: "unknown",
        requiresAuth: false,
        apiKeyRequired: false,
      },
      discoverySource: args.validatedData.discoverySource || "manual",
      discoveredAt: Date.now(),
      isActive: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Update discovery queue entry status to promoted
    await ctx.db.patch(args.discoveryId, {
      status: "promoted",
      processedAt: Date.now(),
      promotedAt: Date.now(),
    });
  }
});

export const getByCanonicalId = query({
  args: { canonicalId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("company_registry")
      .withIndex("by_canonicalId", q => q.eq("canonicalId", args.canonicalId))
      .unique();
  }
});

export const checkWebsitesBatch = query({
  args: { websites: v.array(v.string()) },
  handler: async (ctx, args) => {
    const results = [];
    for (const site of args.websites) {
      const match = await ctx.db
        .query("company_registry")
        .withIndex("by_website", q => q.eq("website", site))
        .first();
      results.push({ website: site, exists: !!match, company: match });
    }
    return results;
  }
});

export const getByAtsSlug = query({
  args: { platform: v.string(), slug: v.string() },
  handler: async (ctx, args) => {
    const all = await ctx.db.query("company_registry").collect();
    return all.find(c => 
      c.atsConnections.some(conn => conn.platform === args.platform && conn.slug === args.slug)
    ) || null;
  }
});

export const insert = mutation({
  args: {
    record: v.any()
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("company_registry", args.record);
  }
});

export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("company_registry").collect();
  }
});

export const getRegistryStats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("company_registry").collect();
    const active = all.filter(c => c.isActive).length;
    return {
      total: all.length,
      active,
      inactive: all.length - active,
    };
  }
});
