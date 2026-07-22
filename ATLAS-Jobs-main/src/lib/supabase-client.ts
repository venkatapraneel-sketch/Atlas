import { useState, useEffect } from 'react';
import { useAuth } from '@/components/auth/custom-auth';

export const api = {
  users: {
    syncClerkUser: "users:syncClerkUser",
  },
  profiles: {
    getVerified: "profiles:getVerified",
    getDraft: "profiles:getDraft",
    updateDraft: "profiles:updateDraft",
    verify: "profiles:verify",
  },
  resumes: {
    get: "resumes:get",
    create: "resumes:create",
    generateUploadUrl: "resumes:generateUploadUrl",
  },
  jobs: {
    getSavedIds: "jobs:getSavedIds",
    listSavedJobs: "jobs:listSavedJobs",
    saveJob: "jobs:saveJob",
    unsaveJob: "jobs:unsaveJob",
  },
  processingJobs: {
    status: "processingJobs:status",
    create: "processingJobs:create",
  },
  matching: {
    listJobsWithMatches: "matching:listJobsWithMatches",
    getMatchCounts: "matching:getMatchCounts",
  },
  ingestionRuns: {
    getActive: "ingestionRuns:getActive",
    listRecent: "ingestionRuns:listRecent",
  },
  applications: {
    getAll: "applications:getAll",
    save: "applications:save",
    updateStatus: "applications:updateStatus",
  },
  company_intelligence: {
    search: "company_intelligence:search",
    listAll: "company_intelligence:listAll",
    getCompanyDetails: "company_intelligence:getCompanyDetails",
  },
  career: {
    getCareerProfile: "career:getCareerProfile",
    listResumeVersions: "career:listResumeVersions",
    listCoverLetters: "career:listCoverLetters",
    listInterviewSessions: "career:listInterviewSessions",
    listRecommendations: "career:listRecommendations",
    listOpportunities: "career:listOpportunities",
    getCareerAnalytics: "career:getCareerAnalytics",
    updateOnboardingProfile: "career:updateOnboardingProfile",
    setActiveResumeVersion: "career:setActiveResumeVersion",
    deleteResumeVersion: "career:deleteResumeVersion",
    deleteCoverLetter: "career:deleteCoverLetter",
    dismissOpportunity: "career:dismissOpportunity",
    updateRecommendationStatus: "career:updateRecommendationStatus",
    markOpportunitySeen: "career:markOpportunitySeen",
  }
} as Record<string, Record<string, string>>;

function getInternalUserId(clerkId: string): string {
  if (clerkId === "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY") {
    return "ms778y0z98hsd0wy54bbvty0z58918tt";
  }
  return clerkId;
}

export function useQuery(queryReference: any, args?: any) {
  const [data, setData] = useState<any>(undefined);
  const { userId: clerkId } = useAuth();
  
  const queryStr = typeof queryReference === 'string' ? queryReference : String(queryReference);
  const argsKey = JSON.stringify(args || {});

  useEffect(() => {
    if (args === "skip") {
      setData(undefined);
      return;
    }
    
    // Determine active userId
    const activeUserId = args?.userId || args?.clerkId || clerkId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY";
    const resolvedInternalUserId = getInternalUserId(activeUserId);

    let isMounted = true;
    setData(undefined); // set loading state

    async function fetchData() {
      try {
        let fetchUrl = '';
        let headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (queryStr === "profiles:getVerified" || queryStr === "profiles:getDraft") {
          const status = queryStr.includes("Verified") ? "verified" : "draft";
          fetchUrl = `/api/supabase/rest/v1/candidate_profiles?user_id=eq.${resolvedInternalUserId}&status=eq.${status}&order=creation_time.desc&limit=1`;
        } 
        else if (queryStr === "resumes:get") {
          const resumeId = args?.resumeId;
          fetchUrl = `/api/supabase/rest/v1/resumes?id=eq.${resumeId}`;
        }
        else if (queryStr === "jobs:getSavedIds") {
          fetchUrl = `/api/supabase/rest/v1/saved_jobs?user_id=eq.${resolvedInternalUserId}`;
        }
        else if (queryStr === "jobs:listSavedJobs") {
          fetchUrl = `/api/supabase/rest/v1/saved_jobs?user_id=eq.${resolvedInternalUserId}&select=*,jobs(*)`;
        }
        else if (queryStr === "matching:listJobsWithMatches") {
          const params = new URLSearchParams();
          params.append('userId', resolvedInternalUserId);
          if (args?.limit) params.append('limit', String(args.limit));
          if (args?.offset) params.append('offset', String(args.offset));
          if (args?.search) params.append('search', args.search);
          if (args?.sponsorsVisa !== undefined) params.append('sponsorsVisa', String(args.sponsorsVisa));
          if (args?.remoteStatus) params.append('remoteStatus', args.remoteStatus.join(','));
          if (args?.atsPlatform) params.append('atsPlatform', args.atsPlatform.join(','));
          if (args?.employmentType) params.append('employmentType', args.employmentType.join(','));
          if (args?.disciplines) params.append('disciplines', args.disciplines.join(','));
          if (args?.sortBy) params.append('sortBy', args.sortBy);
          
          fetchUrl = `/api/jobs/list?${params.toString()}`;
        }
        else if (queryStr === "processingJobs:status") {
          const jobId = args?.jobId;
          fetchUrl = `/api/supabase/rest/v1/processing_jobs?id=eq.${jobId}`;
        }
        else if (queryStr === "applications:getAll") {
          fetchUrl = `/api/supabase/rest/v1/applications?user_id=eq.${resolvedInternalUserId}`;
        }
        else if (queryStr === "company_intelligence:search" || queryStr === "company_intelligence:listAll") {
          fetchUrl = `/api/supabase/rest/v1/company_registry?select=*`;
          if (args?.query) {
            fetchUrl += `&name=ilike.*${args.query}*`;
          }
        }
        else if (queryStr === "company_intelligence:getCompanyDetails") {
          const companyId = args?.id;
          fetchUrl = `/api/supabase/rest/v1/company_registry?id=eq.${companyId}`;
        }
        else if (queryStr.startsWith("career:")) {
          const suffix = queryStr.split(':')[1];
          const tableMap: Record<string, string> = {
            getCareerProfile: "career_profiles",
            listResumeVersions: "resume_versions",
            listCoverLetters: "cover_letters",
            listInterviewSessions: "interview_sessions",
            listRecommendations: "career_recommendations",
            listOpportunities: "opportunity_radar",
            getCareerAnalytics: "career_analytics"
          };
          const table = tableMap[suffix] || "career_profiles";
          fetchUrl = `/api/supabase/rest/v1/${table}?user_id=eq.${resolvedInternalUserId}`;
        }
        else if (queryStr === "ingestionRuns:getActive") {
          fetchUrl = `/api/supabase/rest/v1/job_ingestion_runs?status=eq.running`;
        }
        else if (queryStr === "ingestionRuns:listRecent") {
          fetchUrl = `/api/supabase/rest/v1/job_ingestion_runs?order=started_at.desc&limit=${args?.limit || 10}`;
        }
        else if (queryStr === "matching:getMatchCounts") {
          if (isMounted) setData({ totalCount: 0, matchedCount: 0 });
          return;
        }
        else {
          console.warn('[SupabaseClient] Unhandled query:', queryStr);
          if (isMounted) setData(null);
          return;
        }

        // Retry logic: try up to 3 times with 1s delay for transient failures
        let res: Response | null = null;
        let lastErr: Error | null = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            res = await fetch(fetchUrl, { headers });
            if (res.ok) break;
            lastErr = new Error(`Fetch failed for ${queryStr} (status ${res.status})`);
          } catch (e: any) {
            lastErr = e;
          }
          if (attempt < 2) await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
        }
        if (!res || !res.ok) {
          throw lastErr || new Error(`Fetch failed for ${queryStr}`);
        }
        const json = await res.json();
        
        if (!isMounted) return;

        let result: any = json;
        if (queryStr === "profiles:getVerified" || queryStr === "profiles:getDraft") {
          const profile = json[0] || null;
          if (profile) {
            for (const key of ["skills", "education", "projects", "leadership", "certifications", "other_links", "metadata"]) {
              if (typeof profile[key] === 'string') {
                try { profile[key] = JSON.parse(profile[key]); } catch(_) {}
              }
            }
            profile.resumeId = profile.resume_id;
            profile.experienceYears = profile.experience_years;
            profile.githubUrl = profile.github_url;
            profile.linkedinUrl = profile.linkedin_url;
            profile.portfolioUrl = profile.portfolio_url;
            profile.leetcodeUrl = profile.leetcode_url;
            profile.otherLinks = profile.other_links;
          }
          result = profile;
        }
        else if (queryStr === "resumes:get") {
          const r = json[0] || null;
          if (r) {
            r.fileName = r.file_name;
            r.fileStorageId = r.file_storage_id;
            r.rawText = r.raw_text;
            r.isTailored = r.is_tailored;
          }
          result = r;
        }
        else if (queryStr === "jobs:getSavedIds") {
          result = json.map((item: any) => item.job_id);
        }
        else if (queryStr === "jobs:listSavedJobs") {
          result = json.map((item: any) => {
            const job = item.jobs || item.job || {};
            return {
              ...item,
              ...job,
              _id: job.id || item.job_id,
            };
          });
        }
        else if (queryStr === "matching:listJobsWithMatches") {
          result = json;
        }
        else if (queryStr === "processingJobs:status") {
          const job = json[0] || null;
          result = job ? { status: job.status, error: job.error } : null;
        }
        else if (queryStr === "applications:getAll") {
          result = json.map((app: any) => ({
            ...app,
            _id: app.id,
            userId: app.user_id,
            jobId: app.job_id,
            appliedAt: app.applied_at,
            coverLetter: app.cover_letter,
            callbackStatus: app.callback_status,
          }));
        }
        else if (queryStr === "company_intelligence:getCompanyDetails") {
          const comp = json[0] || null;
          result = comp ? { id: comp.id, name: comp.name, overview: comp.overview, website: comp.website, size: comp.size } : null;
        }
        else if (queryStr.startsWith("career:list") || queryStr === "career:getCareerProfile" || queryStr === "career:getCareerAnalytics") {
          result = json;
        }
        else if (queryStr === "ingestionRuns:getActive") {
          result = json[0] || null;
        }
        else if (queryStr === "ingestionRuns:listRecent") {
          result = json;
        }
        
        setData(result);
      } catch (err) {
        console.error('[SupabaseClient] Error fetching query:', queryStr, err);
        if (isMounted) setData(null);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [queryStr, argsKey, clerkId]);

  return data;
}

export function useMutation(mutationReference: any) {
  const { userId: clerkId } = useAuth();
  const mutationStr = typeof mutationReference === 'string' ? mutationReference : String(mutationReference);

  return async (args: any) => {
    const activeUserId = args?.userId || args?.clerkId || clerkId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY";
    const resolvedInternalUserId = getInternalUserId(activeUserId);

    let targetUrl = '';
    let method = 'POST';
    let body: any = {};
    let headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (mutationStr === "users:syncClerkUser") {
      targetUrl = `/api/supabase/rest/v1/users`;
      method = 'POST';
      headers['Prefer'] = 'resolution=merge-duplicates';
      body = {
        id: resolvedInternalUserId,
        clerk_id: args.clerkId,
        email: args.email,
        name: args.name,
        created_at: Date.now(),
        creation_time: Date.now()
      };
    }
    else if (mutationStr === "resumes:create") {
      try {
        await fetch(`/api/supabase/rest/v1/resumes?user_id=eq.${resolvedInternalUserId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ deleted_at: Date.now() })
        });
      } catch (err) {
        console.error('[SupabaseClient] soft delete resumes failed:', err);
      }

      targetUrl = `/api/supabase/rest/v1/resumes`;
      method = 'POST';
      const resumeId = args.resumeId || `res_${Math.random().toString(36).substr(2, 9)}`;
      body = {
        id: resumeId,
        user_id: resolvedInternalUserId,
        file_name: args.fileName,
        file_storage_id: args.fileStorageId,
        file_format: args.fileFormat || 'pdf',
        is_tailored: false,
        status: 'processing',
        raw_text: '',
        created_at: Date.now(),
        creation_time: Date.now()
      };
      
      const res = await fetch(targetUrl, { method, headers, body: JSON.stringify(body) });
      if (!res.ok) throw new Error('Failed to create resume in Supabase');
      return resumeId;
    }
    else if (mutationStr === "resumes:generateUploadUrl") {
      return `/api/resumes/upload`;
    }
    else if (mutationStr === "processingJobs:create") {
      targetUrl = `/api/supabase/rest/v1/processing_jobs`;
      method = 'POST';
      const jobId = args.jobId || `job_${Math.random().toString(36).substr(2, 9)}`;
      body = {
        id: jobId,
        user_id: resolvedInternalUserId,
        job_type: args.jobType,
        status: 'pending',
        target_id: args.targetId,
        created_at: Date.now(),
        creation_time: Date.now(),
        updated_at: Date.now()
      };
      
      const res = await fetch(targetUrl, { method, headers, body: JSON.stringify(body) });
      if (!res.ok) throw new Error('Failed to create processing job');
      return jobId;
    }
    else if (mutationStr === "profiles:updateDraft") {
      const profile = args.profile || args || {};
      const profileId = profile.profileId || args.profileId;
      if (profileId) {
        targetUrl = `/api/supabase/rest/v1/candidate_profiles?id=eq.${profileId}`;
      } else {
        targetUrl = `/api/supabase/rest/v1/candidate_profiles?user_id=eq.${resolvedInternalUserId}&status=eq.draft`;
      }
      method = 'PATCH';
      body = {
        summary: profile.summary,
        experience_years: profile.experienceYears,
        skills: typeof profile.skills === 'string' ? profile.skills : JSON.stringify(profile.skills || []),
        education: typeof profile.education === 'string' ? profile.education : JSON.stringify(profile.education || []),
        projects: typeof profile.projects === 'string' ? profile.projects : JSON.stringify(profile.projects || []),
        leadership: typeof profile.leadership === 'string' ? profile.leadership : JSON.stringify(profile.leadership || []),
        certifications: typeof profile.certifications === 'string' ? profile.certifications : JSON.stringify(profile.certifications || []),
        github_url: profile.githubUrl,
        linkedin_url: profile.linkedinUrl,
        portfolio_url: profile.portfolioUrl,
        leetcode_url: profile.leetcodeUrl,
        other_links: typeof profile.otherLinks === 'string' ? profile.otherLinks : JSON.stringify(profile.otherLinks || []),
      };
      if (profile.metadata !== undefined) {
        body.metadata = typeof profile.metadata === 'string' ? profile.metadata : JSON.stringify(profile.metadata);
      }
    }
    else if (mutationStr === "profiles:verify") {
      // 1. Archive any existing verified profiles so the new one becomes the single source of truth
      try {
        await fetch(`/api/supabase/rest/v1/candidate_profiles?user_id=eq.${resolvedInternalUserId}&status=eq.verified`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'archived' })
        });
      } catch (err) {
        console.error('[SupabaseClient] archive old verified profiles failed:', err);
      }

      // 2. Mark resume as verified if resumeId provided
      try {
        const resumeId = args.resumeId;
        if (resumeId) {
          await fetch(`/api/supabase/rest/v1/resumes?id=eq.${resumeId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'verified' })
          });
        }
      } catch (err) {
        console.error('[SupabaseClient] verify resume failed:', err);
      }

      // 3. Promote the draft to verified
      targetUrl = `/api/supabase/rest/v1/candidate_profiles?user_id=eq.${resolvedInternalUserId}&status=eq.draft`;
      method = 'PATCH';
      body = {
        status: 'verified'
      };
    }
    else if (mutationStr === "jobs:saveJob") {
      targetUrl = `/api/supabase/rest/v1/saved_jobs`;
      method = 'POST';
      body = {
        id: `save_${resolvedInternalUserId.substring(0,6)}_${args.jobId.substring(0,6)}`,
        user_id: resolvedInternalUserId,
        job_id: args.jobId,
        created_at: Date.now(),
        creation_time: Date.now()
      };
    }
    else if (mutationStr === "jobs:unsaveJob") {
      targetUrl = `/api/supabase/rest/v1/saved_jobs?user_id=eq.${resolvedInternalUserId}&job_id=eq.${args.jobId}`;
      method = 'DELETE';
    }
    else if (mutationStr === "applications:save") {
      targetUrl = `/api/supabase/rest/v1/applications`;
      method = 'POST';
      body = {
        id: args.id || `app_${Math.random().toString(36).substr(2, 9)}`,
        user_id: resolvedInternalUserId,
        job_id: args.jobId,
        status: args.status || 'applied',
        applied_at: Date.now(),
        creation_time: Date.now()
      };
    }
    else if (mutationStr === "applications:updateStatus") {
      targetUrl = `/api/supabase/rest/v1/applications?id=eq.${args.id}`;
      method = 'PATCH';
      body = {
        status: args.status
      };
    }
    else if (mutationStr.startsWith("career:delete") || mutationStr === "career:dismissOpportunity") {
      console.log('[SupabaseClient] Mutation delete called:', mutationStr);
      return;
    }
    else {
      console.warn('[SupabaseClient] Unhandled mutation:', mutationStr);
      return;
    }

    const fetchOptions: RequestInit = {
      method,
      headers,
    };
    if (method !== 'DELETE') {
      fetchOptions.body = JSON.stringify(body);
    }

    const res = await fetch(targetUrl, fetchOptions);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      // Don't throw for syncClerkUser — it's best-effort
      if (mutationStr === "users:syncClerkUser") {
        console.warn('[SupabaseClient] syncClerkUser failed (non-critical):', errText);
        return { success: false };
      }
      throw new Error(`Mutation ${mutationStr} failed: ${errText}`);
    }

    try {
      return await res.json();
    } catch (_) {
      return { success: true };
    }
  };
}
