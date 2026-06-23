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
function getGroupKey(job: {
  company: string;
  title: string;
  location?: string;
  employmentType?: string;
  remoteStatus?: string;
}) {
  const normCompany = job.company
    .toLowerCase()
    .replace(/\b(inc|corp|corporation|technologies|technology|llc|co|ltd|limited|group|systems|solutions)\b/gi, "")
    .replace(/[^\w\s]/g, "")
    .trim()
    .replace(/\s+/g, " ");

  const normTitle = job.title
    .toLowerCase()
    .replace(/\s*[\(\-\[].*?(remote|hybrid|onsite|contract|full\s*time|intern|grad|united\s*states|us|usa|canada|uk|germany|india)[\)\-\]].*/gi, "")
    .replace(/[^\w\s]/g, "")
    .trim()
    .replace(/\s+/g, " ");

  const normLocation = (job.location || "").toLowerCase().trim().replace(/\s+/g, " ");
  const normEmploymentType = (job.employmentType || "").toLowerCase().trim();
  const normRemoteStatus = (job.remoteStatus || "").toLowerCase().trim();

  return `${normCompany}|${normTitle}|${normLocation}|${normEmploymentType}|${normRemoteStatus}`;
}

function compareGroupOpenings(a: any, b: any) {
  // 1. Highest Match Score
  const scoreA = a.match?.matchScore ?? -1;
  const scoreB = b.match?.matchScore ?? -1;
  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  // 2. Newest Posting
  const dateA = a.datePosted ?? 0;
  const dateB = b.datePosted ?? 0;
  if (dateB !== dateA) {
    return dateB - dateA;
  }

  // 3. Highest Salary
  const salaryA = a.salary?.max ?? a.salary?.min ?? 0;
  const salaryB = b.salary?.max ?? b.salary?.min ?? 0;
  if (salaryB !== salaryA) {
    return salaryB - salaryA;
  }

  // 4. Most Complete Description
  const descLenA = a.description?.length ?? 0;
  const descLenB = b.description?.length ?? 0;
  if (descLenB !== descLenA) {
    return descLenB - descLenA;
  }

  // 5. Verified Link
  const isHttpsA = (a.url || "").startsWith("https://") ? 1 : 0;
  const isHttpsB = (b.url || "").startsWith("https://") ? 1 : 0;
  if (isHttpsB !== isHttpsA) {
    return isHttpsB - isHttpsA;
  }

  // 6. Most Recently Updated
  const updatedA = a.updatedAt ?? a.createdAt ?? 0;
  const updatedB = b.updatedAt ?? b.createdAt ?? 0;
  return updatedB - updatedA;
}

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

    let jobsWithMatches = [];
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

    // Group the jobs
    const groupedJobsMap = new Map<string, typeof jobsWithMatches>();
    for (const job of jobsWithMatches) {
      const key = getGroupKey(job);
      if (!groupedJobsMap.has(key)) {
        groupedJobsMap.set(key, []);
      }
      groupedJobsMap.get(key)!.push(job);
    }

    const groupedJobs = [];
    for (const [key, openings] of groupedJobsMap.entries()) {
      openings.sort(compareGroupOpenings);
      const rep = openings[0];

      let minSalary: number | undefined;
      let maxSalary: number | undefined;
      let salaryCurrency: string | undefined;
      let salaryInterval: string | undefined;
      for (const op of openings) {
        if (op.salary) {
          if (op.salary.min !== undefined) {
            minSalary = minSalary === undefined ? op.salary.min : Math.min(minSalary, op.salary.min);
          }
          if (op.salary.max !== undefined) {
            maxSalary = maxSalary === undefined ? op.salary.max : Math.max(maxSalary, op.salary.max);
          }
          if (op.salary.currency) salaryCurrency = op.salary.currency;
          if (op.salary.interval) salaryInterval = op.salary.interval;
        }
      }

      let newestPostingDate = 0;
      let oldestPostingDate = Infinity;
      for (const op of openings) {
        if (op.datePosted) {
          newestPostingDate = Math.max(newestPostingDate, op.datePosted);
          oldestPostingDate = Math.min(oldestPostingDate, op.datePosted);
        }
      }
      if (oldestPostingDate === Infinity) oldestPostingDate = newestPostingDate;

      let maxMatchScore = -1;
      for (const op of openings) {
        if (op.match?.matchScore !== undefined) {
          maxMatchScore = Math.max(maxMatchScore, op.match.matchScore);
        }
      }

      groupedJobs.push({
        ...rep,
        isGroup: true,
        groupKey: key,
        openingsCount: openings.length,
        minSalary,
        maxSalary,
        salaryCurrency,
        salaryInterval,
        newestPostingDate,
        oldestPostingDate,
        maxMatchScore: maxMatchScore >= 0 ? maxMatchScore : undefined,
        allOpenings: openings,
      });
    }

    // Sort by newest posting date by default for company details page
    groupedJobs.sort((a, b) => b.newestPostingDate - a.newestPostingDate);
    jobsWithMatches = groupedJobs;

    let candidateInsights = null;
    let applicationHistory = [];

    if (user) {
      // 1. Fetch Application History (Layer 12)
      const allCompanyJobs = await ctx.db
        .query("jobs")
        .withIndex("by_company", (q) => q.eq("company", company.name))
        .collect();
      const allJobIds = new Set(allCompanyJobs.map((j) => j._id));
      const allJobsMap = new Map(allCompanyJobs.map((j) => [j._id, j]));

      const userApps = await ctx.db
        .query("applications")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .collect();

      const companyApps = userApps.filter((app) => allJobIds.has(app.jobId));
      for (const app of companyApps) {
        const j = allJobsMap.get(app.jobId);
        let resumeName = "Default Resume";
        if (app.resumeVersionId) {
          const res = await ctx.db.get(app.resumeVersionId);
          if (res) resumeName = res.fileName;
        }
        applicationHistory.push({
          applicationId: app._id,
          jobId: app.jobId,
          jobTitle: j?.title || "Unknown Position",
          status: app.status,
          appliedAt: app.appliedAt,
          callbackStatus: app.callbackStatus || "waiting",
          resumeName,
          coverLetter: app.coverLetter || undefined,
          interviewFeedback: app.interviewFeedback || undefined,
        });
      }

      // 2. Fetch Candidate Profile for Candidate Insights (Layer 7) and Career Fit (Layer 15)
      const profile = await ctx.db
        .query("candidate_profiles")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .unique();

      if (profile && intelligence) {
        // Flatten candidate skills
        const candidateSkills = new Set(
          profile.skills.flatMap((cat) => cat.skills.map((s) => s.toLowerCase().trim()))
        );

        // Get company skills and technology stack
        const companyTech = intelligence.technologyStack;
        const requestedSkillsList = (intelligence.skillsRequested || []).map((s) => s.name);
        
        // Merge all company tech stack languages/frameworks/etc.
        const companySkills = new Set([
          ...companyTech.languages.map((s) => s.toLowerCase().trim()),
          ...companyTech.frameworks.map((s) => s.toLowerCase().trim()),
          ...companyTech.cloudPlatforms.map((s) => s.toLowerCase().trim()),
          ...companyTech.databases.map((s) => s.toLowerCase().trim()),
          ...companyTech.aiTechnologies.map((s) => s.toLowerCase().trim()),
          ...companyTech.infrastructureTools.map((s) => s.toLowerCase().trim()),
          ...requestedSkillsList.map((s) => s.toLowerCase().trim()),
        ]);

        const matched = [];
        const missing = [];
        
        // Match them
        for (const skill of companySkills) {
          // Find original casing
          let originalCasing = skill;
          const findOriginal = (arr: string[]) => arr.find((a) => a.toLowerCase().trim() === skill);
          const found = findOriginal(companyTech.languages) ||
                        findOriginal(companyTech.frameworks) ||
                        findOriginal(companyTech.cloudPlatforms) ||
                        findOriginal(companyTech.databases) ||
                        findOriginal(companyTech.aiTechnologies) ||
                        findOriginal(companyTech.infrastructureTools) ||
                        (intelligence.skillsRequested || []).find((s) => s.name.toLowerCase().trim() === skill)?.name ||
                        skill;
          
          if (candidateSkills.has(skill)) {
            matched.push(found);
          } else {
            missing.push(found);
          }
        }

        // Calculate skill match percentage
        const totalReqCount = companySkills.size;
        const skillMatchPercentage = totalReqCount > 0 ? Math.round((matched.length / totalReqCount) * 100) : 100;

        // Generate certification suggestions based on missing skills
        const certMap: Record<string, string> = {
          "aws": "AWS Certified Solutions Architect",
          "gcp": "Google Cloud Certified Professional Cloud Architect",
          "azure": "Microsoft Certified: Azure Solutions Architect Expert",
          "kubernetes": "Certified Kubernetes Administrator (CKA)",
          "docker": "Docker Certified Associate",
          "python": "PCEP – Certified Entry-Level Python Programmer",
          "react": "React Nanodegree or Meta Front-End Developer Certificate",
          "typescript": "TypeScript Professional Certificate",
          "terraform": "HashiCorp Certified: Terraform Associate",
        };
        const certSuggestions = [];
        for (const s of missing) {
          const key = s.toLowerCase();
          if (certMap[key]) certSuggestions.push(certMap[key]);
        }
        if (certSuggestions.length === 0) {
          certSuggestions.push("CompTIA Security+ or Certified ScrumMaster (CSM)");
        }

        // Generate recommended projects based on missing skills
        const recommendedProjects = [];
        if (missing.includes("Go") || missing.includes("GCP")) {
          recommendedProjects.push("Build a microservices pipeline using Go and deploy to GCP Cloud Run.");
        }
        if (missing.includes("React") || missing.includes("TypeScript")) {
          recommendedProjects.push("Develop a highly responsive portfolio app using Next.js and TypeScript.");
        }
        if (missing.includes("PostgreSQL") || missing.includes("Redis")) {
          recommendedProjects.push("Create a web scraper cache using Redis as buffer and PostgreSQL for persistent storage.");
        }
        if (recommendedProjects.length === 0) {
          recommendedProjects.push("Build a fullstack SaaS dashboard demonstrating horizontal scaling and advanced caching.");
        }

        // Why work here checklist (Layer 15)
        const whyWorkHereExplanation = [];
        if (matched.includes("Python") || matched.includes("React") || matched.includes("AWS")) {
          const sampleMatch = matched.find(m => ["Python", "React", "AWS"].includes(m));
          whyWorkHereExplanation.push(`✓ Excellent ${sampleMatch} alignment`);
        } else if (matched.length > 0) {
          whyWorkHereExplanation.push(`✓ Excellent ${matched[0]} alignment`);
        }
        if (companyTech.aiTechnologies.length > 0 || (intelligence.industry?.toLowerCase() || "").includes("internet") || (intelligence.industry?.toLowerCase() || "").includes("software")) {
          whyWorkHereExplanation.push("✓ Strong technical ecosystem and stack");
        }
        if (intelligence.remoteHiring) {
          whyWorkHereExplanation.push("✓ Remote opportunities and flexible work status");
        }
        whyWorkHereExplanation.push("✓ High learning potential and career growth");

        const missingBulletPoints = missing.slice(0, 3).map((s) => `✗ ${s}`);

        candidateInsights = {
          strengths: matched.slice(0, 5),
          weaknesses: missing.slice(0, 5),
          missingSkills: missing.slice(0, 10),
          recommendedProjects: recommendedProjects.slice(0, 2),
          certificationSuggestions: certSuggestions.slice(0, 3),
          skillMatchPercentage,
          whyWorkHereExplanation,
          missingBulletPoints,
        };
      }
    }

    return {
      company,
      intelligence: intelligence || undefined,
      openJobs: jobsWithMatches,
      candidateInsights: candidateInsights || undefined,
      applicationHistory: applicationHistory.length > 0 ? applicationHistory : undefined,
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
    parentCompany: v.optional(v.string()),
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
    growthRate: v.optional(v.number()),
    growthIndicator: v.optional(v.string()),
    remotePercentage: v.optional(v.number()),
    hybridPercentage: v.optional(v.number()),

    // Technology Intelligence
    technologyStack: v.object({
      languages: v.array(v.string()),
      frameworks: v.array(v.string()),
      cloudPlatforms: v.array(v.string()),
      databases: v.array(v.string()),
      developerTools: v.array(v.string()),
      aiTechnologies: v.array(v.string()),
      infrastructureTools: v.array(v.string()),
      mobileStack: v.optional(v.array(v.string())),
      backendStack: v.optional(v.array(v.string())),
      frontendStack: v.optional(v.array(v.string())),
    }),
    engineeringCulture: v.optional(v.string()),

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
    resumeParsingStrictness: v.optional(v.string()),
    knownApplicationFlow: v.optional(v.array(v.string())),

    // Interview Intelligence
    interviewStages: v.array(v.string()),
    interviewFormat: v.optional(v.string()),
    commonTechnicalTopics: v.array(v.string()),
    behavioralFocus: v.array(v.string()),
    codingExpectations: v.optional(v.string()),
    systemDesignExpectations: v.optional(v.string()),
    estimatedInterviewDifficulty: v.string(),
    typicalRounds: v.optional(v.number()),
    codingRounds: v.optional(v.number()),
    behavioralRounds: v.optional(v.number()),
    systemDesignRounds: v.optional(v.number()),
    oaProvider: v.optional(v.string()),
    preparationTips: v.optional(v.array(v.string())),

    // Compensation Intelligence
    compensation: v.optional(v.object({
      internSalary: v.optional(v.string()),
      newGradSalary: v.optional(v.string()),
      seniorSalary: v.optional(v.string()),
      bonus: v.optional(v.string()),
      rsus: v.optional(v.string()),
      signingBonus: v.optional(v.string()),
      locationDifferences: v.optional(v.string()),
      salarySource: v.optional(v.string()),
    })),

    // Company Health
    funding: v.optional(v.string()),
    ipoStatus: v.optional(v.string()),
    valuation: v.optional(v.string()),
    revenue: v.optional(v.string()),
    layoffs: v.optional(v.string()),
    hiringFreeze: v.optional(v.boolean()),
    acquisitions: v.optional(v.array(v.string())),
    expansionPlans: v.optional(v.string()),

    // Job Quality
    jobQuality: v.optional(v.object({
      overallScore: v.number(),
      remoteFlexibility: v.string(),
      salaryTransparency: v.string(),
      responseRate: v.string(),
      postingFreshness: v.string(),
      postingQuality: v.string(),
      duplicateFrequency: v.string(),
      expiredFrequency: v.string(),
      recruiterResponsiveness: v.string()
    })),

    // AI Summary
    whyWorkHere: v.optional(v.array(v.string())),

    // Timeline
    timeline: v.optional(v.array(v.object({
      year: v.number(),
      event: v.string()
    }))),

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
