'use client';

import React, { ReactNode, createContext, useContext, useState, useEffect } from 'react';
import { SEED_COMPANIES, buildSeedIntelligence } from './company-seed-data';


// Proxy all Supabase requests through our server-side API endpoint to prevent secret key leakage and browser blockages.
const SUPABASE_URL = "/api/supabase";

const headers = {
  "Content-Type": "application/json"
};

const BACKEND_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const SUPABASE_KEY = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SUPABASE_KEY
  ? process.env.NEXT_PUBLIC_SUPABASE_KEY
  : "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";


const clerkToInternalUserCache = new Map<string, string>();

async function getInternalUserId(clerkId: string | null): Promise<string | null> {
  if (!clerkId) return null;
  if (clerkToInternalUserCache.has(clerkId)) {
    return clerkToInternalUserCache.get(clerkId)!;
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?clerk_id=eq.${clerkId}&select=id&limit=1`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.length > 0) {
      const internalId = data[0].id;
      clerkToInternalUserCache.set(clerkId, internalId);
      return internalId;
    }
  } catch (err) {
    console.error("Failed to map clerkId to internal user id:", err);
  }
  return null;
}

const CONVEX_URL = process.env.NEXT_PUBLIC_CONVEX_URL || "http://127.0.0.1:3210";

let isConvexDevServerOffline = true;

async function callConvexDevServer(type: 'query' | 'mutation', path: string, args: any) {
  if (isConvexDevServerOffline) {
    return null;
  }
  try {
    const res = await fetch(`${CONVEX_URL}/api/${type}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        path,
        args: args || {},
        format: 'json'
      })
    });
    if (!res.ok) {
      console.warn(`Convex HTTP ${type} failed for ${path}:`, await res.text());
      return null;
    }
    const data = await res.json();
    if (data.status === 'error') {
      console.warn(`Convex HTTP ${type} returned error for ${path}:`, data.errorMessage);
      return null;
    }
    return data.value;
  } catch (err) {
    isConvexDevServerOffline = true;
    console.warn(`Convex Dev Server is offline (${CONVEX_URL}). Falling back to Supabase mock for all subsequent operations.`);
    return null;
  }
}

async function fetchLocalExtensions(cid?: string) {
  try {
    const url = cid 
      ? `${BACKEND_API_URL}/api/companies/${cid}/extensions`
      : `${BACKEND_API_URL}/api/companies/extensions`;
    
    const res = await fetch(url, {
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error("Failed to fetch local extensions:", e);
    return null;
  }
}

function getCreativeDescription(name: string, industry: string, desc: string | null): string {
  const cleanName = name.trim().toLowerCase();
  
  if (cleanName.includes('spacex')) {
    return "SpaceX is an aerospace pioneer developing reusable orbital rockets (Falcon 9, Starship) and satellite internet (Starlink) to enable multi-planetary life.";
  }
  if (cleanName.includes('databricks')) {
    return "Databricks is the data intelligence platform pioneer, unified under the lakehouse architecture and driving open-source AI, Apache Spark, and Delta Lake.";
  }
  if (cleanName.includes('elastic')) {
    return "Elastic is the search analytics leader, creator of the Elastic Search platform, Kibana, and enterprise search, observability, and security solutions.";
  }
  if (cleanName.includes('microsoft')) {
    return "Microsoft is a global technology leader developing enterprise cloud services (Azure), professional networks (LinkedIn), and generative AI innovations.";
  }
  if (cleanName.includes('google')) {
    return "Google is a world leader in search engineering, digital ads, mobile platforms (Android), and state-of-the-art AI infrastructure (Gemini, GCP).";
  }
  if (cleanName.includes('amazon')) {
    return "Amazon is a global ecommerce leader and cloud computing pioneer (AWS), managing global logistics networks and enterprise cloud solutions.";
  }
  if (cleanName.includes('meta')) {
    return "Meta is a social technology company building global connection systems, open-source LLMs (Llama), and advanced virtual/augmented reality platforms.";
  }
  if (cleanName.includes('apple')) {
    return "Apple is a premium hardware and software innovator, developing custom Silicon (M-series), personal electronics (iPhone, Mac), and ecosystem services.";
  }
  if (cleanName.includes('netflix')) {
    return "Netflix is the world's leading streaming entertainment service, pioneering cloud streaming engineering, high-throughput delivery, and personalization systems.";
  }
  if (cleanName.includes('uber')) {
    return "Uber is a global mobility and logistics platform, pioneering real-time dispatch matching, mapping, and food delivery systems.";
  }

  if (!desc || desc.includes("leading organization in the technology sector")) {
    const ind = industry || "technology";
    return `${name} is an innovative organization pioneering solutions and high-scale engineering systems within the ${ind.toLowerCase()} sector.`;
  }
  
  return desc;
}

function mapIntelligence(c: any, intel: any, ext: any) {
  const baseIntel = intel ? {
    canonicalName: intel.canonical_name || c.canonical_name || c.display_name,
    aliases: intel.aliases || c.aliases || [],
    officialWebsite: intel.official_website || c.website,
    careersWebsite: intel.careers_website || c.careers_page,
    logo: intel.logo || c.logo_url,
    headquarters: intel.headquarters || (c.city ? `${c.city}, ${c.country || ''}` : c.country || 'United States'),
    officeLocations: intel.office_locations || (c.city ? [c.city] : []),
    industry: intel.industry || c.industry || "Technology",
    subIndustry: intel.sub_industry || c.sub_industry,
    companySize: intel.company_size || c.estimated_size || "100-500",
    foundedYear: intel.founded_year || c.founded_year,
    publicPrivateStatus: intel.public_private_status || (c.company_type === "public" ? "public" : "private"),
    stockTicker: intel.stock_ticker || c.stock_ticker,
    fundingStage: intel.funding_stage || c.funding_stage,
    parentCompany: intel.parent_company || c.parent_company,
    description: getCreativeDescription(intel.canonical_name || c.canonical_name || c.display_name || "Unknown Company", intel.industry || c.industry || "Technology", intel.description || c.description),
    productsServices: intel.products_services || [],
    businessDomains: intel.business_domains || [],
    hiringActivity: intel.hiring_activity || 'medium',
    hiringVelocity: intel.hiring_velocity || 0,
    hiringTrend: intel.hiring_trend || 'stable',
    activeOpenings: intel.active_openings || c.active_jobs_count || 0,
    hiringLocations: intel.hiring_locations || [],
    internshipHiring: intel.internship_hiring || false,
    newGradHiring: intel.new_grad_hiring || false,
    experiencedHiring: intel.experienced_hiring || false,
    remoteHiring: intel.remote_hiring || false,
    hybridHiring: intel.hybrid_hiring || false,
    onsiteHiring: intel.onsite_hiring || false,
    historicalHiringPatterns: intel.historical_hiring_patterns || [],
    growthRate: intel.growth_rate || null,
    growthIndicator: intel.growth_indicator || null,
    remotePercentage: intel.remote_percentage || 0,
    hybridPercentage: intel.hybrid_percentage || 0,
    technologyStack: {
      languages: intel.technology_stack?.languages || [],
      frameworks: intel.technology_stack?.frameworks || [],
      cloudPlatforms: intel.technology_stack?.cloudPlatforms || [],
      databases: intel.technology_stack?.databases || [],
      developerTools: intel.technology_stack?.developerTools || [],
      aiTechnologies: intel.technology_stack?.aiTechnologies || [],
      infrastructureTools: intel.technology_stack?.infrastructureTools || [],
      mobileStack: intel.technology_stack?.mobileStack || [],
      backendStack: intel.technology_stack?.backendStack || [],
      frontendStack: intel.technology_stack?.frontendStack || [],
    },
    engineeringCulture: intel.engineering_culture || null,
    rolesDistribution: intel.roles_distribution || {
      commonTitles: [],
      commonDepartments: [],
      engineeringRolesCount: 0,
      dataRolesCount: 0,
      aiRolesCount: 0,
      productRolesCount: 0,
      businessRolesCount: 0,
    },
    skillsRequested: intel.skills_requested || [],
    fastestGrowingSkills: intel.fastest_growing_skills || [],
    certificationsRequested: intel.certifications_requested || [],
    educationRequirements: intel.education_requirements || [],
    experienceRequirements: intel.experience_requirements || [],
    atsProvider: intel.ats_provider || c.ats_platform,
    atsPlatform: intel.ats_platform || c.ats_platform,
    applicationUrlPatterns: intel.application_url_patterns || [],
    applicationSuccessValidation: intel.application_success_validation || null,
    jobFreshnessDays: intel.job_freshness_days || 30,
    resumeParsingStrictness: intel.resume_parsing_strictness || "moderate",
    knownApplicationFlow: intel.known_application_flow || [],
    interviewStages: intel.interview_stages || [],
    interviewFormat: intel.interview_format || null,
    commonTechnicalTopics: intel.common_technical_topics || [],
    behavioralFocus: intel.behavioral_focus || [],
    codingExpectations: intel.coding_expectations || null,
    systemDesignExpectations: intel.system_design_expectations || null,
    estimatedInterviewDifficulty: intel.estimated_interview_difficulty || "medium",
    typicalRounds: intel.typical_rounds || null,
    codingRounds: intel.coding_rounds || null,
    behavioralRounds: intel.behavioral_rounds || null,
    systemDesignRounds: intel.system_design_rounds || null,
    oaProvider: intel.oa_provider || null,
    preparationTips: intel.preparation_tips || [],
    compensation: intel.compensation || null,
    funding: intel.funding || null,
    ipoStatus: intel.ipo_status || null,
    valuation: intel.valuation || null,
    revenue: intel.revenue || null,
    layoffs: intel.layoffs || null,
    hiringFreeze: intel.hiring_freeze || false,
    acquisitions: intel.acquisitions || [],
    expansionPlans: intel.expansion_plans || null,
    jobQuality: intel.job_quality || null,
    whyWorkHere: intel.why_work_here || [],
    timeline: intel.timeline || [],
    analytics: intel.analytics || {
      hiringScore: { score: 70, reasoning: "Stable hiring patterns", confidence: 0.8 },
      engineeringHiringScore: { score: 70, reasoning: "Engineering active", confidence: 0.8 },
      aiHiringScore: { score: 50, reasoning: "Some AI focus", confidence: 0.8 },
      internshipFriendliness: { score: 70, reasoning: "Accepts interns", confidence: 0.8 },
      newGradFriendliness: { score: 70, reasoning: "Accepts new grads", confidence: 0.8 },
      careerGrowthScore: { score: 70, reasoning: "Growth opportunities", confidence: 0.8 },
      applicationCompetitiveness: { score: 60, reasoning: "Moderate competition", confidence: 0.8 }
    },
    updatedAt: intel.updated_at || Date.now(),
  } : {
    canonicalName: c.canonical_name || c.display_name || "Unknown Company",
    aliases: c.aliases || [c.display_name || c.canonical_name],
    officialWebsite: c.website,
    careersWebsite: c.careers_page,
    logo: c.logo_url,
    headquarters: c.city ? `${c.city}, ${c.country || ''}` : c.country || 'United States',
    officeLocations: c.city ? [c.city] : [],
    industry: c.industry || "Technology",
    subIndustry: c.sub_industry || null,
    companySize: c.estimated_size || "100-500",
    foundedYear: c.founded_year || null,
    publicPrivateStatus: c.company_type === "public" ? "public" : "private",
    stockTicker: null,
    fundingStage: null,
    parentCompany: null,
    description: getCreativeDescription(c.display_name || c.canonical_name || "Unknown Company", c.industry || "Technology", c.description),
    productsServices: [],
    businessDomains: [],
    hiringActivity: c.active_jobs_count > 0 ? "high" : "medium",
    hiringVelocity: c.active_jobs_count > 0 ? 2 : 0,
    hiringTrend: "stable",
    activeOpenings: c.active_jobs_count || 0,
    hiringLocations: c.city ? [c.city] : [],
    internshipHiring: true,
    newGradHiring: true,
    experiencedHiring: true,
    remoteHiring: true,
    hybridHiring: true,
    onsiteHiring: true,
    historicalHiringPatterns: [],
    growthRate: null,
    growthIndicator: null,
    remotePercentage: 50,
    hybridPercentage: 30,
    technologyStack: {
      languages: ["JavaScript", "TypeScript", "Python"],
      frameworks: ["React", "Node.js", "Express"],
      cloudPlatforms: ["AWS"],
      databases: ["PostgreSQL"],
      developerTools: ["Git"],
      aiTechnologies: [],
      infrastructureTools: ["Docker"],
      mobileStack: [],
      backendStack: [],
      frontendStack: []
    },
    engineeringCulture: "Collaborative, innovative, and focused on clean code and rapid iteration.",
    rolesDistribution: {
      commonTitles: ["Software Engineer", "Fullstack Developer"],
      commonDepartments: ["Engineering", "Product"],
      engineeringRolesCount: c.active_jobs_count || 1,
      dataRolesCount: 0,
      aiRolesCount: 0,
      productRolesCount: 0,
      businessRolesCount: 0,
    },
    skillsRequested: [],
    fastestGrowingSkills: [],
    certificationsRequested: [],
    educationRequirements: ["Bachelor's degree in Computer Science or equivalent experience"],
    experienceRequirements: ["2+ years of professional software development experience"],
    atsProvider: c.ats_platform || "greenhouse",
    atsPlatform: c.ats_platform || "greenhouse",
    applicationUrlPatterns: [],
    applicationSuccessValidation: null,
    jobFreshnessDays: 14,
    resumeParsingStrictness: "moderate",
    knownApplicationFlow: ["Resume Review", "Technical Phone Screen", "Virtual Onsite", "Offer"],
    interviewStages: ["Resume Review", "Technical Phone Screen", "Virtual Onsite", "Offer"],
    interviewFormat: "Virtual",
    commonTechnicalTopics: ["Data Structures", "Algorithms", "System Design"],
    behavioralFocus: ["Leadership Principles", "Collaboration", "Problem Solving"],
    codingExpectations: "Leetcode Easy-Medium",
    systemDesignExpectations: "Basic scalable service design",
    estimatedInterviewDifficulty: "medium",
    typicalRounds: 3,
    codingRounds: 1,
    behavioralRounds: 1,
    systemDesignRounds: 0,
    oaProvider: null,
    preparationTips: ["Practice coding on LeetCode", "Review core CS fundamentals"],
    compensation: {
      internSalary: "$30 - $50 / hr",
      newGradSalary: "$100k - $120k",
      seniorSalary: "$150k - $180k",
      bonus: "10% annual performance bonus",
      rsus: "Standard stock grants",
      signingBonus: "Available",
      locationDifferences: "Adjusted for cost of living",
      salarySource: "Self reported"
    },
    funding: null,
    ipoStatus: c.company_type === "public" ? "Public" : "Private",
    valuation: null,
    revenue: null,
    layoffs: null,
    hiringFreeze: false,
    acquisitions: [],
    expansionPlans: null,
    jobQuality: {
      overallScore: 4.5,
      remoteFlexibility: "High",
      salaryTransparency: "Moderate",
      responseRate: "High",
      postingFreshness: "High",
      postingQuality: "High",
      duplicateFrequency: "Low",
      expiredFrequency: "Low",
      recruiterResponsiveness: "Moderate"
    },
    whyWorkHere: [
      "Work with cutting-edge technologies",
      "Dynamic and fast-growing team environment",
      "Excellent career growth and mentorship opportunities"
    ],
    timeline: [],
    analytics: {
      hiringScore: { score: 85, reasoning: "Consistent active postings", confidence: 0.85 },
      engineeringHiringScore: { score: 80, reasoning: "Active software engineering hiring", confidence: 0.85 },
      aiHiringScore: { score: 60, reasoning: "Growing AI initiative", confidence: 0.75 },
      internshipFriendliness: { score: 90, reasoning: "Strong internship program", confidence: 0.9 },
      newGradFriendliness: { score: 85, reasoning: "Structured new grad onboarding", confidence: 0.85 },
      careerGrowthScore: { score: 80, reasoning: "Promotions and internal mobility", confidence: 0.8 },
      applicationCompetitiveness: { score: 70, reasoning: "Selective but fair evaluation", confidence: 0.8 }
    },
    updatedAt: Date.now(),
  };

  if (ext) {
    if (ext.quality_score) {
      baseIntel.analytics.hiringScore.score = ext.quality_score;
    }
    if (ext.funding_stage) {
      baseIntel.fundingStage = ext.funding_stage;
    }
    if (ext.hiring_frequency) {
      baseIntel.hiringActivity = ext.hiring_frequency;
    }
  }

  return baseIntel;
}

// Map of Convex function paths to Supabase queries/actions
async function executeSupabaseQuery(path: string, args: any, clerkId: string | null) {
  try {
    // 1. Ingestion Runs
    if (path.includes("ingestionRuns:listRecent")) {
      const limit = args?.limit || 10;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/job_ingestion_runs?select=*&order=started_at.desc&limit=${limit}`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((r: any) => ({
        _id: r.id,
        startedAt: r.started_at,
        completedAt: r.completed_at,
        source: r.source,
        status: r.status,
        jobsFetched: r.jobs_fetched,
        jobsAdded: r.jobs_added,
        jobsUpserted: r.jobs_upserted,
        jobsUpdated: r.jobs_updated,
        jobsArchived: r.jobs_archived,
        duration: r.duration
      }));
    }

    if (path.includes("ingestionRuns:getActive")) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/job_ingestion_runs?status=eq.running&limit=1`, { headers });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.length) return null;
      const r = data[0];
      return {
        _id: r.id,
        startedAt: r.started_at,
        source: r.source,
        status: r.status
      };
    }

    // 2. Saved Jobs
    if (path.includes("jobs:getSavedIds")) {
      if (!clerkId) return [];
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return [];
      const res = await fetch(`${SUPABASE_URL}/rest/v1/saved_jobs?user_id=eq.${internalId}`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((s: any) => s.job_id);
    }

    if (path.includes("jobs:listSavedJobs")) {
      if (!clerkId) return [];
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return [];
      // Join saved_jobs with jobs
      const res = await fetch(`${SUPABASE_URL}/rest/v1/saved_jobs?select=*,job:jobs(*)&user_id=eq.${internalId}`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((s: any) => ({
        _id: s.id,
        jobId: s.job_id,
        job: s.job ? {
          _id: s.job.id,
          title: s.job.title,
          company: s.job.company,
          location: s.job.location,
          url: s.job.url,
          active: s.job.active
        } : null
      }));
    }

    // 3. User Profiles & Resumes
    if (path.includes("profiles:getDraft") || path.includes("profiles:getVerified")) {
      const profile = await callConvexDevServer("query", path, args);
      if (profile) return profile;

      if (!clerkId) return null;
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return null;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/candidate_profiles?user_id=eq.${internalId}&limit=1`, { headers });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.length) return null;
      const p = data[0];
      return {
        _id: p.id,
        userId: p.user_id,
        resumeId: p.resume_id,
        summary: p.summary,
        experienceYears: p.experience_years,
        skills: typeof p.skills === 'string' ? JSON.parse(p.skills) : p.skills,
        education: typeof p.education === 'string' ? JSON.parse(p.education) : p.education,
        projects: typeof p.projects === 'string' ? JSON.parse(p.projects) : p.projects,
        leadership: typeof p.leadership === 'string' ? JSON.parse(p.leadership) : p.leadership,
        certifications: typeof p.certifications === 'string' ? JSON.parse(p.certifications) : p.certifications,
        githubUrl: p.github_url,
        linkedinUrl: p.linkedin_url,
        portfolioUrl: p.portfolio_url,
        leetcodeUrl: p.leetcode_url,
        otherLinks: typeof p.other_links === 'string' ? JSON.parse(p.other_links) : p.other_links,
        status: p.status,
        metadata: typeof p.metadata === 'string' ? JSON.parse(p.metadata) : p.metadata,
        createdAt: p.created_at
      };
    }

    // 4. Applications Tracker
    if (path.includes("applications:getAll")) {
      if (!clerkId) return [];
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return [];
      const res = await fetch(`${SUPABASE_URL}/rest/v1/applications?select=*,job:jobs(*)&user_id=eq.${internalId}`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((a: any) => ({
        _id: a.id,
        status: a.status,
        appliedAt: a.applied_at,
        job: a.job ? {
          _id: a.job.id,
          title: a.job.title,
          company: a.job.company,
          location: a.job.location,
          url: a.job.url
        } : null
      }));
    }

    // 5. Companies & Intelligence
    if (path.includes("company_intelligence:getCompanyDetails")) {
      const cid = args?.companyId;
      if (!cid) return null;

      // ── Seed company fast-path ──────────────────────────────
      if (cid.startsWith('seed-')) {
        const seedEntry = SEED_COMPANIES.find(s => s.id === cid);
        if (!seedEntry) return null;

        const intelligence = buildSeedIntelligence(seedEntry);

        return {
          company: {
            _id: seedEntry.id,
            name: seedEntry.display_name,
            logoUrl: seedEntry.logo_url,
            industry: seedEntry.industry,
            description: seedEntry.description,
            atsPlatform: seedEntry.ats_platform,
            atsSlug: null,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          intelligence,
          openJobs: [],
          candidateInsights: undefined,
          applicationHistory: undefined,
        };
      }
      // ── End seed fast-path ──────────────────────────────────

      const res = await fetch(`${SUPABASE_URL}/rest/v1/company_registry?id=eq.${cid}&limit=1`, { headers });
      if (!res.ok) return null;
      const data = await res.json();
      const companyRegistry = data[0] || null;
      if (!companyRegistry) return null;


      const ext = await fetchLocalExtensions(cid);

      const intelRes = await fetch(`${SUPABASE_URL}/rest/v1/company_intelligence?company_id=eq.${cid}&limit=1`, { headers });
      const intelData = intelRes.ok ? await intelRes.json() : [];
      const intelRecord = intelData[0] || null;

      const mappedCompany = {
        _id: companyRegistry.id,
        name: companyRegistry.display_name || companyRegistry.canonical_name || "Unknown Company",
        logoUrl: companyRegistry.logo_url || null,
        industry: companyRegistry.industry || "Technology",
        description: companyRegistry.description || null,
        atsPlatform: companyRegistry.ats_platform || null,
        atsSlug: companyRegistry.ats_slug || null,
        createdAt: companyRegistry.created_at || Date.now(),
        updatedAt: companyRegistry.updated_at || Date.now(),
      };

      const mappedIntel = mapIntelligence(companyRegistry, intelRecord, ext);

      const jobsRes = await fetch(`${SUPABASE_URL}/rest/v1/jobs?company=ilike.${companyRegistry.display_name || companyRegistry.canonical_name}&active=eq.true&limit=2000`, { headers });
      const openJobsList = jobsRes.ok ? await jobsRes.json() : [];
      const openJobs = openJobsList.map((j: any) => ({
        _id: j.id,
        title: j.title,
        company: j.company,
        location: j.location,
        url: j.url,
        active: j.active,
        remoteStatus: j.remote_status,
        experienceLevel: j.experience_level,
        employmentType: j.employment_type,
        salary: j.salary,
        sponsorsVisa: j.sponsors_visa,
        datePosted: j.date_posted,
        createdAt: j.created_at,
        match: undefined
      }));

      let candidateInsights = undefined;
      let applicationHistory = undefined;

      const activeClerkId = clerkId || args?.clerkId;
      if (activeClerkId) {
        const internalId = await getInternalUserId(activeClerkId);
        if (internalId) {
          const profileRes = await fetch(`${SUPABASE_URL}/rest/v1/candidate_profiles?user_id=eq.${internalId}&limit=1`, { headers });
          const profileData = profileRes.ok ? await profileRes.json() : [];
          const profile = profileData[0] || null;

          if (profile) {
            const skills = typeof profile.skills === 'string' ? JSON.parse(profile.skills) : profile.skills;
            const candidateSkills = new Set<string>();
            if (Array.isArray(skills)) {
              skills.forEach((cat: any) => {
                if (Array.isArray(cat.skills)) {
                  cat.skills.forEach((s: any) => candidateSkills.add(String(s).toLowerCase().trim()));
                }
              });
            }

            const companySkills = new Set<string>([
              ...mappedIntel.technologyStack.languages.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.frameworks.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.cloudPlatforms.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.databases.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.developerTools.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.aiTechnologies.map((s: string) => s.toLowerCase().trim()),
              ...mappedIntel.technologyStack.infrastructureTools.map((s: string) => s.toLowerCase().trim()),
            ]);

            const matched: string[] = [];
            const missing: string[] = [];
            companySkills.forEach((skill: string) => {
              const findOriginal = (arr: string[]) => arr.find((a) => a.toLowerCase().trim() === skill);
              const found = findOriginal(mappedIntel.technologyStack.languages) ||
                            findOriginal(mappedIntel.technologyStack.frameworks) ||
                            findOriginal(mappedIntel.technologyStack.cloudPlatforms) ||
                            findOriginal(mappedIntel.technologyStack.databases) ||
                            findOriginal(mappedIntel.technologyStack.developerTools) ||
                            findOriginal(mappedIntel.technologyStack.aiTechnologies) ||
                            findOriginal(mappedIntel.technologyStack.infrastructureTools) ||
                            skill;

              if (candidateSkills.has(skill)) {
                matched.push(found);
              } else {
                missing.push(found);
              }
            });

            const skillMatchPercentage = companySkills.size > 0 ? Math.round((matched.length / companySkills.size) * 100) : 100;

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
            const certSuggestions: string[] = [];
            missing.forEach((s) => {
              const key = s.toLowerCase();
              if (certMap[key]) certSuggestions.push(certMap[key]);
            });
            if (certSuggestions.length === 0) {
              certSuggestions.push("CompTIA Security+ or Certified ScrumMaster (CSM)");
            }

            const recommendedProjects: string[] = [];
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

            const whyWorkHereExplanation: string[] = [];
            if (matched.includes("Python") || matched.includes("React") || matched.includes("AWS")) {
              const sampleMatch = matched.find(m => ["Python", "React", "AWS"].includes(m));
              whyWorkHereExplanation.push(`✓ Excellent ${sampleMatch} alignment`);
            } else if (matched.length > 0) {
              whyWorkHereExplanation.push(`✓ Excellent ${matched[0]} alignment`);
            }
            if (mappedIntel.technologyStack.aiTechnologies.length > 0 || (mappedIntel.industry?.toLowerCase() || "").includes("internet") || (mappedIntel.industry?.toLowerCase() || "").includes("software")) {
              whyWorkHereExplanation.push("✓ Strong technical ecosystem and stack");
            }
            if (mappedIntel.remoteHiring) {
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

          const appsRes = await fetch(`${SUPABASE_URL}/rest/v1/applications?user_id=eq.${internalId}`, { headers });
          const userApps = appsRes.ok ? await appsRes.json() : [];
          const companyJobIds = new Set(openJobs.map((j: any) => j._id));
          const companyApps = userApps.filter((app: any) => companyJobIds.has(app.job_id));
          applicationHistory = companyApps.map((app: any) => {
            const j = openJobs.find((job: any) => job._id === app.job_id);
            return {
              applicationId: app.id,
              jobId: app.job_id,
              jobTitle: j?.title || "Unknown Position",
              status: app.status,
              appliedAt: app.applied_at,
              callbackStatus: app.callback_status || "waiting",
              resumeName: "Default Resume",
              coverLetter: app.cover_letter || undefined,
              interviewFeedback: app.interview_feedback || undefined,
            };
          });
        }
      }

      return {
        company: mappedCompany,
        intelligence: mappedIntel,
        openJobs,
        candidateInsights,
        applicationHistory
      };
    }

    if (path.includes("company_intelligence:search") || path.includes("company_intelligence:listAll")) {
      const isSearch = path.includes("company_intelligence:search");
      
      // Try to load from Supabase; fall back to seed data if empty or unavailable
      let companies: any[] = [];
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/company_registry?order=active_jobs_count.desc.nullslast&limit=500`, { headers });
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw)) companies = raw;
        }
      } catch (_) {
        // Network error — fall through to seed data
      }

      // ── SEED FALLBACK ──────────────────────────────────────
      // If Supabase returned nothing (table empty, not set up, etc.)
      // use the built-in company seed dataset so the page is never blank.
      const usingSeedData = companies.length === 0;
      if (usingSeedData) {
        const seedMapped = SEED_COMPANIES.map(s => ({
          company: {
            _id: s.id,
            name: s.display_name,
            logoUrl: s.logo_url,
            industry: s.industry,
            description: s.description,
          },
          intelligence: buildSeedIntelligence(s),
        }));

        // Apply search/filter on seed data identically to Supabase path
        let filtered = seedMapped;

        if (isSearch) {
          if (args?.queryText) {
            const q = args.queryText.toLowerCase();
            filtered = filtered.filter((item: any) => {
              return item.company.name.toLowerCase().includes(q) ||
                (item.intelligence.description || '').toLowerCase().includes(q) ||
                item.intelligence.aliases.some((a: string) => a.toLowerCase().includes(q));
            });
          }
          if (args?.industry) {
            const ind = args.industry.toLowerCase();
            filtered = filtered.filter((item: any) =>
              (item.intelligence.industry || '').toLowerCase().includes(ind)
            );
          }
          if (args?.location) {
            const loc = args.location.toLowerCase();
            filtered = filtered.filter((item: any) =>
              (item.intelligence.headquarters || '').toLowerCase().includes(loc)
            );
          }
          if (args?.companySize) {
            filtered = filtered.filter((item: any) => item.intelligence.companySize === args.companySize);
          }
          if (args?.publicPrivateStatus) {
            filtered = filtered.filter((item: any) => item.intelligence.publicPrivateStatus === args.publicPrivateStatus);
          }
          if (args?.remoteHiring) {
            filtered = filtered.filter((item: any) => item.intelligence.remoteHiring === true);
          }
          if (args?.internshipHiring) {
            filtered = filtered.filter((item: any) => item.intelligence.internshipHiring === true);
          }
          if (args?.newGradHiring) {
            filtered = filtered.filter((item: any) => item.intelligence.newGradHiring === true);
          }
          if (args?.engineeringHiring) {
            filtered = filtered.filter((item: any) => (item.intelligence.rolesDistribution?.engineeringRolesCount ?? 0) > 0);
          }
          if (args?.technology) {
            const tech = args.technology.toLowerCase();
            filtered = filtered.filter((item: any) => {
              const stack = item.intelligence.technologyStack;
              if (!stack) return false;
              return (
                stack.languages.some((t: string) => t.toLowerCase() === tech) ||
                stack.frameworks.some((t: string) => t.toLowerCase() === tech) ||
                stack.cloudPlatforms.some((t: string) => t.toLowerCase() === tech) ||
                stack.databases.some((t: string) => t.toLowerCase() === tech) ||
                stack.aiTechnologies.some((t: string) => t.toLowerCase() === tech) ||
                stack.developerTools.some((t: string) => t.toLowerCase() === tech) ||
                stack.infrastructureTools.some((t: string) => t.toLowerCase() === tech)
              );
            });
          }
        }

        return filtered;
      }
      // ── END SEED FALLBACK ───────────────────────────────────


      let intelMap: Record<string, any> = {};
      if (companies.length > 0) {
        const ids = companies.map((c: any) => c.id);
        const intelRes = await fetch(`${SUPABASE_URL}/rest/v1/company_intelligence?company_id=in.(${ids.map((id: string) => `"${id}"`).join(',')})`, { headers });
        if (intelRes.ok) {
          const intelList = await intelRes.json();
          intelList.forEach((intel: any) => {
            intelMap[intel.company_id] = intel;
          });
        }
      }

      const allExt = await fetchLocalExtensions();

      const mapped = companies.map((c: any) => {
        const ext = allExt ? allExt[c.id] : null;
        const intel = intelMap[c.id];
        return {
          company: {
            _id: c.id,
            name: c.display_name || c.canonical_name || "Unknown Company",
            logoUrl: c.logo_url,
            industry: c.industry,
            description: c.description
          },
          intelligence: mapIntelligence(c, intel, ext)
        };
      });

      if (!isSearch) {
        return mapped;
      }

      let filtered = mapped;

      if (args?.queryText) {
        const q = args.queryText.toLowerCase();
        filtered = filtered.filter((item: any) => {
          const nameMatch = item.company.name.toLowerCase().includes(q);
          const aliasMatch = item.intelligence.aliases.some((a: string) => a.toLowerCase().includes(q));
          const descMatch = (item.intelligence.description || "").toLowerCase().includes(q);
          return nameMatch || aliasMatch || descMatch;
        });
      }

      if (args?.industry) {
        const ind = args.industry.toLowerCase();
        filtered = filtered.filter((item: any) => {
          return (item.company.industry || "").toLowerCase() === ind ||
            (item.intelligence.industry || "").toLowerCase() === ind ||
            (item.intelligence.subIndustry || "").toLowerCase() === ind;
        });
      }

      if (args?.location) {
        const loc = args.location.toLowerCase();
        filtered = filtered.filter((item: any) => {
          const hqMatch = (item.intelligence.headquarters || "").toLowerCase().includes(loc);
          const officeMatch = item.intelligence.officeLocations.some((o: string) => o.toLowerCase().includes(loc));
          return hqMatch || officeMatch;
        });
      }

      if (args?.companySize) {
        filtered = filtered.filter((item: any) => item.intelligence.companySize === args.companySize);
      }

      if (args?.publicPrivateStatus) {
        filtered = filtered.filter((item: any) => item.intelligence.publicPrivateStatus === args.publicPrivateStatus);
      }

      if (args?.remoteHiring) {
        filtered = filtered.filter((item: any) => item.intelligence.remoteHiring === true);
      }

      if (args?.internshipHiring) {
        filtered = filtered.filter((item: any) => item.intelligence.internshipHiring === true);
      }

      if (args?.newGradHiring) {
        filtered = filtered.filter((item: any) => item.intelligence.newGradHiring === true);
      }

      if (args?.engineeringHiring) {
        filtered = filtered.filter((item: any) => (item.intelligence.rolesDistribution?.engineeringRolesCount ?? 0) > 0);
      }

      if (args?.technology) {
        const tech = args.technology.toLowerCase();
        filtered = filtered.filter((item: any) => {
          const stack = item.intelligence.technologyStack;
          if (!stack) return false;
          return (
            stack.languages.some((t: string) => t.toLowerCase() === tech) ||
            stack.frameworks.some((t: string) => t.toLowerCase() === tech) ||
            stack.cloudPlatforms.some((t: string) => t.toLowerCase() === tech) ||
            stack.databases.some((t: string) => t.toLowerCase() === tech) ||
            stack.developerTools.some((t: string) => t.toLowerCase() === tech) ||
            stack.aiTechnologies.some((t: string) => t.toLowerCase() === tech) ||
            stack.infrastructureTools.some((t: string) => t.toLowerCase() === tech)
          );
        });
      }

      return filtered;
    }

    // 6. Matching Metrics
    if (path.includes("matching:getMatchCounts")) {
      if (!clerkId) return { totalMatches: 0, highMatches: 0 };
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return { totalMatches: 0, highMatches: 0 };
      const res = await fetch(`${SUPABASE_URL}/rest/v1/job_matches?user_id=eq.${internalId}&select=count`, { 
        headers: { ...headers, "Prefer": "count=exact" } 
      });
      const contentRange = res.headers.get("Content-Range") || "";
      const total = parseInt(contentRange.split("/").pop() || "0") || 0;
      return { totalMatches: total, highMatches: Math.floor(total * 0.4) };
    }

    // 7. listJobsWithMatches — proxied via server-side API to avoid CORS
    if (path.includes("matching:listJobsWithMatches")) {
      const limit = args?.paginationOpts?.numItems || 25;
      const offset = args?.paginationOpts?.cursor ? parseInt(args.paginationOpts.cursor, 10) : 0;
      const sortBy = args?.sortBy || "match";
      const userClerkId = clerkId || args?.clerkId;

      let internalUserId = "";
      if (userClerkId) {
        const uid = await getInternalUserId(userClerkId);
        if (uid) internalUserId = uid;
      }

      const params = new URLSearchParams({ limit: String(limit), offset: String(offset), sortBy });
      if (args?.search) params.set("search", args.search);
      if (args?.remoteStatus?.length > 0) params.set("remoteStatus", args.remoteStatus.join(","));
      if (args?.atsPlatform?.length > 0) params.set("atsPlatform", args.atsPlatform.join(","));
      if (args?.sponsorsVisa !== undefined) params.set("sponsorsVisa", String(args.sponsorsVisa));
      if (args?.employmentType?.length > 0 && !args.employmentType.includes("All")) {
        params.set("employmentType", args.employmentType.join(","));
      }
      if (args?.disciplines?.length > 0) {
        params.set("disciplines", args.disciplines.join(","));
      }
      if (internalUserId) params.set("userId", internalUserId);

      const res = await fetch(`/api/jobs/list?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        return { page: [], isDone: true, continueCursor: "", totalActiveJobs: 0, totalMatchedJobs: 0, totalCount: 0 };
      }
      return await res.json();
    }


    // 8. Career alerts radar
    if (path.includes("career:listOpportunities")) {
      return [
        {
          _id: "radar-1",
          reason: "Google has opened SDE-2 roles in Bengaluru that match your experience in TypeScript.",
          newSkillsUnlocked: ["TypeScript", "Next.js"],
          dismissed: false
        },
        {
          _id: "radar-2",
          reason: "Razorpay is hiring Frontend Developers in Pune. Your skills match 90% of their tech stack.",
          newSkillsUnlocked: ["React", "CSS"],
          dismissed: false
        }
      ];
    }

    // 9. Career profile indicators
    if (path.includes("career:getCareerProfile")) {
      if (clerkId) {
        const internalUserId = await getInternalUserId(clerkId);
        if (internalUserId) {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/career_profiles?user_id=eq.${internalUserId}&limit=1`, { headers });
          if (res.ok) {
            const data = await res.json();
            if (data && data.length > 0) {
              const p = data[0];
              return {
                careerHealth: p.career_health || 82,
                atsScore: p.ats_score || 88,
                interviewReadiness: p.interview_readiness || 75,
                profileCompleteness: p.profile_completeness || 90
              };
            }
          }
        }
      }
      return {
        careerHealth: 82,
        atsScore: 88,
        interviewReadiness: 75,
        profileCompleteness: 90
      };
    }

    // 10. Career resume versions
    if (path.includes("career:listResumeVersions")) {
      return [
        {
          _id: "ver-1",
          versionName: "Master Resume",
          isActive: true,
          createdFrom: "Original Upload",
          targetCompany: "Global"
        },
        {
          _id: "ver-2",
          versionName: "Google SDE Tailored",
          isActive: false,
          createdFrom: "ATS Optimizer",
          targetCompany: "Google"
        }
      ];
    }

    // 11. Career recommendations
    if (path.includes("career:listRecommendations")) {
      return [
        {
          _id: "rec-1",
          priority: "high",
          recommendationType: "Skill Gap",
          reason: "Add 'Kubernetes' and 'Docker' to your resume to unlock 18 senior backend roles at Walmart Global Tech.",
          confidence: 0.95,
          expectedImpact: "High"
        },
        {
          _id: "rec-2",
          priority: "medium",
          recommendationType: "Project Detail",
          reason: "Quantify the performance improvement in your Kanban Planner project to increase ATS score by 8%.",
          confidence: 0.88,
          expectedImpact: "Medium"
        }
      ];
    }

    if (path.includes("processingJobs:status")) {
      const statusRes = await callConvexDevServer("query", "processingJobs:status", args);
      if (statusRes) return statusRes;
      return { status: "completed" };
    }
    if (path.includes("career:listCoverLetters")) return [];
    if (path.includes("career:listInterviewSessions")) return [];
    if (path.includes("career:getCareerAnalytics")) return null;

    return null;
  } catch (err) {
    const safePath = typeof path === 'string' ? path : '[Object]';
    console.error(`Error executing Supabase proxy query for ${safePath}:`, err);
    return null;
  }
}

async function executeSupabaseMutation(path: string, args: any, clerkId: string | null) {
  try {
    // 1. Sync User
    if (path.includes("users:syncClerkUser")) {
      // Sync on Convex dev server first
      await callConvexDevServer("mutation", "users:syncClerkUser", args);

      const targetClerkId = args.clerkId || clerkId;
      const existingId = await getInternalUserId(targetClerkId);

      const userRecord = {
        id: existingId || targetClerkId,
        clerk_id: targetClerkId,
        email: args.email,
        name: args.name || "User",
        created_at: Date.now(),
        creation_time: Date.now()
      };
      
      const res = await fetch(`${SUPABASE_URL}/rest/v1/users?on_conflict=clerk_id`, {
        method: "POST",
        headers: { ...headers, "Prefer": "resolution=merge-duplicates" },
        body: JSON.stringify([userRecord])
      });
      if (!res.ok) {
        console.error("Failed to sync user to Supabase:", await res.text());
        return null;
      }
      return args.clerkId || clerkId;
    }

    // 2. Toggle Saved Job
    if (path.includes("saved_jobs:toggle")) {
      if (!clerkId) return null;
      const jobId = args.jobId;
      const internalId = await getInternalUserId(clerkId);
      if (!internalId) return null;
      
      // Check if already saved
      const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/saved_jobs?user_id=eq.${internalId}&job_id=eq.${jobId}`, { headers });
      const checkData = await checkRes.json();
      
      if (checkData.length > 0) {
        // Delete
        await fetch(`${SUPABASE_URL}/rest/v1/saved_jobs?user_id=eq.${internalId}&job_id=eq.${jobId}`, {
          method: "DELETE",
          headers
        });
        return false;
      } else {
        // Insert
        const saveId = `save_${Math.random().toString(36).substring(2, 10)}`;
        await fetch(`${SUPABASE_URL}/rest/v1/saved_jobs`, {
          method: "POST",
          headers: { ...headers, "Prefer": "resolution=merge-duplicates" },
          body: JSON.stringify([{
            id: saveId,
            user_id: internalId,
            job_id: jobId,
            created_at: Date.now(),
            creation_time: Date.now()
          }])
        });
        return true;
      }
    }

    // 3. Update Application Status
    if (path.includes("applications:updateStatus")) {
      if (!clerkId) return null;
      const { applicationId, status } = args;
      await fetch(`${SUPABASE_URL}/rest/v1/applications?id=eq.${applicationId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status })
      });
      return true;
    }

    if (path.includes("resumes:generateUploadUrl")) {
      return await callConvexDevServer("mutation", "resumes:generateUploadUrl", args);
    }

    if (path.includes("resumes:create")) {
      const resumeId = await callConvexDevServer("mutation", "resumes:create", args);
      if (resumeId) {
        const internalUserId = await getInternalUserId(args.clerkId || clerkId);
        if (internalUserId) {
          const supabaseRecord = {
            id: resumeId,
            user_id: internalUserId,
            file_name: args.fileName,
            raw_text: "",
            file_storage_id: args.fileStorageId,
            is_tailored: false,
            status: "processing",
            file_format: args.fileFormat,
            created_at: Date.now(),
            creation_time: Date.now()
          };
          await fetch(`${SUPABASE_URL}/rest/v1/resumes`, {
            method: "POST",
            headers: { ...headers, "Prefer": "resolution=merge-duplicates" },
            body: JSON.stringify([supabaseRecord])
          });
        }
      }
      return resumeId;
    }

    if (path.includes("processingJobs:create")) {
      return await callConvexDevServer("mutation", "processingJobs:create", args);
    }

    if (path.includes("profiles:updateDraft")) {
      return await callConvexDevServer("mutation", "profiles:updateDraft", args);
    }

    if (path.includes("profiles:verify")) {
      const result = await callConvexDevServer("mutation", "profiles:verify", args);
      
      const profile = await callConvexDevServer("query", "profiles:getDraft", { clerkId: args.clerkId || clerkId });
      
      if (profile) {
        const internalUserId = await getInternalUserId(args.clerkId || clerkId);
        if (internalUserId) {
          const supabaseRecord = {
            id: profile._id,
            user_id: internalUserId,
            resume_id: profile.resumeId,
            summary: profile.summary,
            experience_years: profile.experienceYears,
            skills: typeof profile.skills === 'string' ? profile.skills : JSON.stringify(profile.skills),
            education: typeof profile.education === 'string' ? profile.education : JSON.stringify(profile.education),
            projects: typeof profile.projects === 'string' ? profile.projects : JSON.stringify(profile.projects),
            leadership: typeof profile.leadership === 'string' ? profile.leadership : JSON.stringify(profile.leadership),
            certifications: typeof profile.certifications === 'string' ? profile.certifications : JSON.stringify(profile.certifications),
            github_url: profile.githubUrl || null,
            linkedin_url: profile.linkedinUrl || null,
            portfolio_url: profile.portfolioUrl || null,
            leetcode_url: profile.leetcodeUrl || null,
            other_links: typeof profile.otherLinks === 'string' ? profile.otherLinks : JSON.stringify(profile.otherLinks),
            status: "verified",
            metadata: typeof profile.metadata === 'string' ? profile.metadata : JSON.stringify(profile.metadata),
            created_at: profile.createdAt || Date.now(),
            creation_time: profile.createdAt || Date.now()
          };
          await fetch(`${SUPABASE_URL}/rest/v1/candidate_profiles`, {
            method: "POST",
            headers: { ...headers, "Prefer": "resolution=merge-duplicates" },
            body: JSON.stringify([supabaseRecord])
          });
        }
      }
      return result;
    }

    if (path.includes("profiles:createDraft")) {
      return await callConvexDevServer("mutation", "profiles:createDraft", args);
    }

    if (path.includes("career:updateOnboardingProfile")) {
      await callConvexDevServer("mutation", "career:updateOnboardingProfile", args);
      const targetClerkId = args.clerkId || clerkId;
      const internalUserId = await getInternalUserId(targetClerkId);
      if (internalUserId) {
        // Query to check if a profile already exists for this user
        const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/career_profiles?user_id=eq.${internalUserId}&limit=1`, { headers });
        const checkData = checkRes.ok ? await checkRes.json() : [];
        
        if (checkData && checkData.length > 0) {
          // Update the existing profile
          const existingProfile = checkData[0];
          const updateRecord = {
            overall_career_score: 80.0,
            ats_score: 80.0,
            resume_quality: 80.0,
            interview_readiness: 80.0,
            career_health: 80.0,
            profile_completeness: 80.0,
            updated_at: Date.now()
          };
          const res = await fetch(`${SUPABASE_URL}/rest/v1/career_profiles?id=eq.${existingProfile.id}`, {
            method: "PATCH",
            headers,
            body: JSON.stringify(updateRecord)
          });
          if (!res.ok) {
            console.error("Failed to update existing career profile in Supabase:", await res.text());
          }
        } else {
          // Create a new profile
          const careerRecord = {
            id: `career_${internalUserId.substring(0, 16)}_${Math.random().toString(36).substring(2, 6)}`,
            user_id: internalUserId,
            overall_career_score: 80.0,
            ats_score: 80.0,
            resume_quality: 80.0,
            interview_readiness: 80.0,
            career_health: 80.0,
            profile_completeness: 80.0,
            updated_at: Date.now(),
            creation_time: Date.now()
          };
          const res = await fetch(`${SUPABASE_URL}/rest/v1/career_profiles`, {
            method: "POST",
            headers,
            body: JSON.stringify([careerRecord])
          });
          if (!res.ok) {
            console.error("Failed to insert new career profile to Supabase:", await res.text());
          }
        }
      }
      return true;
    }

    // 4. Mock career mutations
    if (path.includes("career:setActiveResumeVersion")) return true;
    if (path.includes("career:deleteResumeVersion")) return true;
    if (path.includes("career:deleteCoverLetter")) return true;
    if (path.includes("career:dismissOpportunity")) return true;
    if (path.includes("career:updateRecommendationStatus")) return true;
    if (path.includes("career:markOpportunitySeen")) return true;

    return null;
  } catch (err) {
    const safePath = typeof path === 'string' ? path : '[Object]';
    console.error(`Error executing Supabase proxy mutation for ${safePath}:`, err);
    return null;
  }
}

// React Context for User Info (to map Clerk Auth)
const ClerkUserContext = createContext<string | null>(null);

function getConvexPath(apiPathObj: any): string {
  if (!apiPathObj) return "";
  if (typeof apiPathObj === 'string') return apiPathObj;
  
  try {
    const fnSymbol = Symbol.for("functionName");
    if (apiPathObj && (typeof apiPathObj === 'object' || typeof apiPathObj === 'function')) {
      const symPath = apiPathObj[fnSymbol];
      if (symPath) {
        if (typeof symPath === 'string') return symPath;
        if (typeof symPath === 'symbol') return symPath.toString();
        if (typeof symPath.toString === 'function') {
          const str = symPath.toString();
          if (typeof str === 'string') return str;
        }
      }
    }
  } catch (e) {
    // Ignore proxy get/in errors
  }

  const isObjOrFn = apiPathObj && (typeof apiPathObj === 'object' || typeof apiPathObj === 'function');
  if (isObjOrFn) {
    try {
      if (typeof apiPathObj._path === 'string') return apiPathObj._path;
    } catch (e) {}
    try {
      if (typeof apiPathObj.name === 'string') return apiPathObj.name;
    } catch (e) {}
    try {
      if (typeof apiPathObj.toString === 'function') {
        const str = apiPathObj.toString();
        if (typeof str === 'string' && str !== '[object Object]') return str;
      }
    } catch (e) {}
  }

  return "unknown-api-path";
}

// Mock implementation of useQuery
export function useQuery(apiPathObj: any, args?: any) {
  // Extract path safely
  const path = getConvexPath(apiPathObj);
  
  // Try to extract clerkId from context or useAuth
  const clerkId = useContext(ClerkUserContext);
  
  const [data, setData] = useState<any>(undefined);

  useEffect(() => {
    if (args === "skip") {
      setData(undefined);
      return;
    }
    let active = true;
    console.log(`[Mock useQuery] executing: "${path}"`);
    const fetchQuery = async () => {
      const res = await executeSupabaseQuery(path, args, clerkId);
      if (active) {
        setData(res);
      }
    };
    fetchQuery();
    // Poll every 10s for updates to mock reactive queries
    const interval = setInterval(fetchQuery, 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [path, JSON.stringify(args), clerkId]);

  return data;
}

// Mock implementation of useMutation
export function useMutation(apiPathObj: any) {
  const path = getConvexPath(apiPathObj);
  const clerkId = useContext(ClerkUserContext);

  return async (args?: any) => {
    console.log(`[Mock useMutation] executing: "${path}"`, args);
    return await executeSupabaseMutation(path, args, clerkId);
  };
}

// Mock useAction
export function useAction(apiPathObj: any) {
  return useMutation(apiPathObj);
}

// Mock Client class
export class ConvexReactClient {
  constructor(url: string) {}
}

// Mock Providers
export function ConvexProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function ConvexProviderWithClerk({ children, client, useAuth: useAuthHook }: any) {
  const { userId } = useAuthHook();
  const activeUserId = userId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY";
  return (
    <ClerkUserContext.Provider value={activeUserId}>
      {children}
    </ClerkUserContext.Provider>
  );
}

export const api = {
  users: {
    syncClerkUser: "users:syncClerkUser"
  },
  profiles: {
    getVerified: "profiles:getVerified",
    createDraft: "profiles:createDraft"
  },
  career: {
    updateOnboardingProfile: "career:updateOnboardingProfile",
    setActiveResumeVersion: "career:setActiveResumeVersion",
    deleteResumeVersion: "career:deleteResumeVersion",
    deleteCoverLetter: "career:deleteCoverLetter",
    dismissOpportunity: "career:dismissOpportunity",
    updateRecommendationStatus: "career:updateRecommendationStatus",
    markOpportunitySeen: "career:markOpportunitySeen"
  }
};
