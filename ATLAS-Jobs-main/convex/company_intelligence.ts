import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get intelligence by companyId
export const getByCompanyId = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("company_intelligence")
      .withIndex("by_companyId", (q) => q.eq("companyId", args.companyId))
      .unique();
  },
});

// Get complete company details, active openings, and match scores
export const getCompanyDetails = query({
  args: { 
    companyId: v.id("companies"),
    clerkId: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const company = await ctx.db.get(args.companyId);
    if (!company) return null;

    const intelligence = await ctx.db
      .query("company_intelligence")
      .withIndex("by_companyId", (q) => q.eq("companyId", args.companyId))
      .unique();

    const openJobs = await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("company", company.name))
      .filter((q) => q.eq(q.field("active"), true))
      .collect();

    let user = null;
    if (args.clerkId) {
      const clerkId = args.clerkId;
      user = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
        .unique();
    }

    const jobsWithMatches = [];
    for (const job of openJobs) {
      let match = null;
      if (user) {
        match = await ctx.db
          .query("job_matches")
          .withIndex("by_userId", (q) => q.eq("userId", user._id))
          .filter((q) => q.eq(q.field("jobId"), job._id))
          .first();
      }
      jobsWithMatches.push({ ...job, match: match || undefined });
    }

    return {
      company,
      intelligence: intelligence || undefined,
      openJobs: jobsWithMatches,
    };
  },
});

// List all companies with their optional intelligence
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    const result = [];
    for (const company of companies) {
      const intel = await ctx.db
        .query("company_intelligence")
        .withIndex("by_companyId", (q) => q.eq("companyId", company._id))
        .unique();
      result.push({
        company,
        intelligence: intel || undefined,
      });
    }
    return result;
  },
});

// Search and filter companies based on multi-dimensional facets
export const search = query({
  args: {
    queryText: v.optional(v.string()),
    industry: v.optional(v.string()),
    technology: v.optional(v.string()),
    location: v.optional(v.string()),
    companySize: v.optional(v.string()),
    publicPrivateStatus: v.optional(v.string()),
    remoteHiring: v.optional(v.boolean()),
    internshipHiring: v.optional(v.boolean()),
    newGradHiring: v.optional(v.boolean()),
    engineeringHiring: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const companies = await ctx.db.query("companies").collect();
    const results = [];

    for (const company of companies) {
      const intel = await ctx.db
        .query("company_intelligence")
        .withIndex("by_companyId", (q) => q.eq("companyId", company._id))
        .unique();

      // Facet matches
      if (args.queryText) {
        const q = args.queryText.toLowerCase();
        const matchesName = company.name.toLowerCase().includes(q);
        const matchesAliases = intel?.aliases.some(alias => alias.toLowerCase().includes(q)) ?? false;
        const matchesDesc = intel?.description?.toLowerCase().includes(q) ?? false;
        if (!matchesName && !matchesAliases && !matchesDesc) continue;
      }

      if (args.industry) {
        const matchesIndustry = company.industry?.toLowerCase() === args.industry.toLowerCase() ||
          intel?.industry?.toLowerCase() === args.industry.toLowerCase() ||
          intel?.subIndustry?.toLowerCase() === args.industry.toLowerCase();
        if (!matchesIndustry) continue;
      }

      if (args.location) {
        const qLoc = args.location.toLowerCase();
        const matchesHQ = intel?.headquarters?.toLowerCase().includes(qLoc) ?? false;
        const matchesLocs = intel?.officeLocations.some(loc => loc.toLowerCase().includes(qLoc)) ?? false;
        if (!matchesHQ && !matchesLocs) continue;
      }

      if (args.companySize && intel?.companySize !== args.companySize) {
        continue;
      }

      if (args.publicPrivateStatus && intel?.publicPrivateStatus !== args.publicPrivateStatus) {
        continue;
      }

      if (args.remoteHiring && intel?.remoteHiring !== true) {
        continue;
      }

      if (args.internshipHiring && intel?.internshipHiring !== true) {
        continue;
      }

      if (args.newGradHiring && intel?.newGradHiring !== true) {
        continue;
      }

      if (args.engineeringHiring && (intel?.rolesDistribution?.engineeringRolesCount ?? 0) === 0) {
        continue;
      }

      if (args.technology) {
        const tech = args.technology.toLowerCase();
        const stack = intel?.technologyStack;
        const matchesTech = stack ? (
          stack.languages.some(t => t.toLowerCase() === tech) ||
          stack.frameworks.some(t => t.toLowerCase() === tech) ||
          stack.cloudPlatforms.some(t => t.toLowerCase() === tech) ||
          stack.databases.some(t => t.toLowerCase() === tech) ||
          stack.developerTools.some(t => t.toLowerCase() === tech) ||
          stack.aiTechnologies.some(t => t.toLowerCase() === tech) ||
          stack.infrastructureTools.some(t => t.toLowerCase() === tech)
        ) : false;
        if (!matchesTech) continue;
      }

      results.push({
        company,
        intelligence: intel || undefined,
      });
    }

    return results;
  },
});

// Upsert intelligence details
export const upsert = mutation({
  args: {
    companyId: v.id("companies"),
    canonicalName: v.string(),
    aliases: v.array(v.string()),
    officialWebsite: v.optional(v.string()),
    careersWebsite: v.optional(v.string()),
    logo: v.optional(v.string()),
    headquarters: v.optional(v.string()),
    officeLocations: v.array(v.string()),
    industry: v.optional(v.string()),
    subIndustry: v.optional(v.string()),
    companySize: v.optional(v.string()),
    foundedYear: v.optional(v.number()),
    publicPrivateStatus: v.string(), // "public" | "private"
    stockTicker: v.optional(v.string()),
    fundingStage: v.optional(v.string()),
    description: v.optional(v.string()),
    productsServices: v.array(v.string()),
    businessDomains: v.array(v.string()),

    // Hiring Intelligence
    hiringActivity: v.string(),
    hiringVelocity: v.number(),
    hiringTrend: v.string(),
    activeOpenings: v.number(),
    hiringLocations: v.array(v.string()),
    internshipHiring: v.boolean(),
    newGradHiring: v.boolean(),
    experiencedHiring: v.boolean(),
    remoteHiring: v.boolean(),
    hybridHiring: v.boolean(),
    onsiteHiring: v.boolean(),
    historicalHiringPatterns: v.optional(v.array(v.object({ year: v.number(), openingsCount: v.number() }))),

    // Technology Intelligence
    technologyStack: v.object({
      languages: v.array(v.string()),
      frameworks: v.array(v.string()),
      cloudPlatforms: v.array(v.string()),
      databases: v.array(v.string()),
      developerTools: v.array(v.string()),
      aiTechnologies: v.array(v.string()),
      infrastructureTools: v.array(v.string()),
    }),

    // Role Intelligence
    rolesDistribution: v.object({
      commonTitles: v.array(v.string()),
      commonDepartments: v.array(v.string()),
      engineeringRolesCount: v.number(),
      dataRolesCount: v.number(),
      aiRolesCount: v.number(),
      productRolesCount: v.number(),
      businessRolesCount: v.number(),
    }),

    // Skill Intelligence
    skillsRequested: v.array(v.object({ name: v.string(), count: v.number(), category: v.string() })),
    fastestGrowingSkills: v.array(v.string()),
    certificationsRequested: v.array(v.string()),
    educationRequirements: v.array(v.string()),
    experienceRequirements: v.array(v.string()),

    // ATS Intelligence
    atsProvider: v.optional(v.string()),
    atsPlatform: v.optional(v.string()),
    applicationUrlPatterns: v.array(v.string()),
    applicationSuccessValidation: v.optional(v.string()),
    jobFreshnessDays: v.optional(v.number()),

    // Interview Intelligence
    interviewStages: v.array(v.string()),
    interviewFormat: v.optional(v.string()),
    commonTechnicalTopics: v.array(v.string()),
    behavioralFocus: v.array(v.string()),
    codingExpectations: v.optional(v.string()),
    systemDesignExpectations: v.optional(v.string()),
    estimatedInterviewDifficulty: v.string(),

    // Company Analytics
    analytics: v.object({
      hiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      engineeringHiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      aiHiringScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      internshipFriendliness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      newGradFriendliness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      careerGrowthScore: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
      applicationCompetitiveness: v.object({ score: v.number(), reasoning: v.string(), confidence: v.number() }),
    }),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("company_intelligence")
      .withIndex("by_companyId", (q) => q.eq("companyId", args.companyId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("company_intelligence", {
      ...args,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

// Retrieve all jobs and their intelligence for a companyName
export const getCompanyJobsAndIntel = query({
  args: { companyName: v.string() },
  handler: async (ctx, args) => {
    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("company", args.companyName))
      .collect();

    const results = [];
    for (const job of jobs) {
      const intel = await ctx.db
        .query("job_intelligence")
        .withIndex("by_jobId", (q) => q.eq("jobId", job._id))
        .unique();
      results.push({
        job,
        intelligence: intel || undefined,
      });
    }
    return results;
  },
});
