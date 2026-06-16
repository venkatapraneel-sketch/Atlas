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
