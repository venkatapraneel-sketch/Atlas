import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Create or update a company
export const upsert = mutation({
  args: {
    name: v.string(),
    website: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
    industry: v.optional(v.string()),
    description: v.optional(v.string()),
    atsPlatform: v.optional(v.string()),
    atsSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Look up by name index
    const existing = await ctx.db
      .query("companies")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .unique();

    if (existing) {
      // Patch company updates
      await ctx.db.patch(existing._id, {
        website: args.website ?? existing.website,
        logoUrl: args.logoUrl ?? existing.logoUrl,
        industry: args.industry ?? existing.industry,
        description: args.description ?? existing.description,
        atsPlatform: args.atsPlatform ?? existing.atsPlatform,
        atsSlug: args.atsSlug ?? existing.atsSlug,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    const companyId = await ctx.db.insert("companies", {
      ...args,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return companyId;
  },
});

// Bulk upsert companies
export const upsertBulk = mutation({
  args: {
    companies: v.array(
      v.object({
        name: v.string(),
        website: v.optional(v.string()),
        logoUrl: v.optional(v.string()),
        industry: v.optional(v.string()),
        description: v.optional(v.string()),
        atsPlatform: v.optional(v.string()),
        atsSlug: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];
    for (const comp of args.companies) {
      const existing = await ctx.db
        .query("companies")
        .withIndex("by_name", (q) => q.eq("name", comp.name))
        .unique();

      if (existing) {
        // Change detection to avoid redundant writes
        const websiteChanged = comp.website !== undefined && comp.website !== existing.website;
        const logoUrlChanged = comp.logoUrl !== undefined && comp.logoUrl !== existing.logoUrl;
        const industryChanged = comp.industry !== undefined && comp.industry !== existing.industry;
        const descriptionChanged = comp.description !== undefined && comp.description !== existing.description;
        const platformChanged = comp.atsPlatform !== undefined && comp.atsPlatform !== existing.atsPlatform;
        const slugChanged = comp.atsSlug !== undefined && comp.atsSlug !== existing.atsSlug;

        if (websiteChanged || logoUrlChanged || industryChanged || descriptionChanged || platformChanged || slugChanged) {
          await ctx.db.patch(existing._id, {
            website: comp.website ?? existing.website,
            logoUrl: comp.logoUrl ?? existing.logoUrl,
            industry: comp.industry ?? existing.industry,
            description: comp.description ?? existing.description,
            atsPlatform: comp.atsPlatform ?? existing.atsPlatform,
            atsSlug: comp.atsSlug ?? existing.atsSlug,
            updatedAt: Date.now(),
          });
        }
        results.push(existing._id);
      } else {
        const companyId = await ctx.db.insert("companies", {
          ...comp,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        results.push(companyId);
      }
    }
    return results;
  },
});

// Get company by name
export const getByName = query({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .unique();
  },
});

// Get company by ID
export const get = query({
  args: { id: v.id("companies") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// List all companies (used for ingestion caching)
export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("companies").collect();
  },
});
