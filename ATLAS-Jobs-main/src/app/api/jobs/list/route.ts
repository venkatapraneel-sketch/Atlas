import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ydupvcyahyjdvfxxwiti.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS";

const SUPABASE_HEADERS = {
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  "Prefer": "count=exact"
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '25');
    const offset = parseInt(searchParams.get('offset') || '0');
    const search = searchParams.get('search') || '';
    const remoteStatus = searchParams.get('remoteStatus') || '';
    const atsPlatform = searchParams.get('atsPlatform') || '';
    const employmentType = searchParams.get('employmentType') || '';
    const sponsorsVisa = searchParams.get('sponsorsVisa');
    const sortBy = searchParams.get('sortBy') || 'newest';
    const userId = searchParams.get('userId') || '';

    const disciplines = searchParams.get('disciplines') || '';

    // Always filter to active jobs only
    const andFilters: string[] = ["active.eq.true"];

    if (search) {
      andFilters.push(`or(title.ilike.*${encodeURIComponent(search)}*,company.ilike.*${encodeURIComponent(search)}*)`);
    }
    if (remoteStatus) {
      const statuses = remoteStatus.split(',').map(s => s.trim().toLowerCase());
      andFilters.push(`remote_status.in.(${statuses.join(',')})`);
    }
    if (atsPlatform) {
      const platforms = atsPlatform.split(',').map(s => s.trim().toLowerCase());
      andFilters.push(`ats_platform.in.(${platforms.join(',')})`);
    }
    if (sponsorsVisa === 'true') {
      andFilters.push(`sponsors_visa.eq.true`);
    }
    if (employmentType) {
      const types = employmentType.split(',').map(t => t.trim());
      const typesOr: string[] = [];
      types.forEach(type => {
        if (type === 'Internship') typesOr.push('employment_type.eq.internship', 'experience_level.eq.intern', 'employment_type.ilike.*intern*');
        else if (type === 'New Grad') typesOr.push('experience_level.eq.entry', 'experience_level.ilike.*new*grad*', 'employment_type.ilike.*grad*');
        else if (type === 'Full-Time') typesOr.push('employment_type.eq.full_time', 'employment_type.eq.full-time', 'employment_type.ilike.*full*');
        else if (type === 'Contract') typesOr.push('employment_type.eq.contract', 'employment_type.ilike.*contract*');
      });
      if (typesOr.length > 0) {
        andFilters.push(`or(${typesOr.join(',')})`);
      }
    }
    if (disciplines) {
      const selectedDiscs = disciplines.split(',').map(d => d.trim());
      const discOr: string[] = [];
      
      const disciplineKeywords: Record<string, string[]> = {
        "Computer Science / Software": ["software", "developer", "computer", "data", "machine learning", "ai", "cloud", "security", "product manager", "ux", "ui", "frontend", "backend", "fullstack", "devops", "systems", "network", "web"],
        "Electrical Engineering": ["electrical", "hardware", "analog", "digital design", "asic", "fpga", "embedded", "firmware", "pcb", "vlsi"],
        "Mechanical Engineering": ["mechanical", "robotics", "mechatronics", "cad", "solidworks"],
        "Civil Engineering": ["civil", "structural", "construction", "geotechnical", "environmental engineering"],
        "Aerospace / Aeronautical": ["aerospace", "aeronautical", "aviation", "propulsion", "aerodynamic", "guidance"],
        "Chemical Engineering": ["chemical", "process engineer", "materials", "biomedical"]
      };

      selectedDiscs.forEach(disc => {
        const keywords = disciplineKeywords[disc];
        if (keywords) {
          keywords.forEach(kw => {
            discOr.push(`title.ilike.*${encodeURIComponent(kw)}*`);
          });
        }
      });

      if (discOr.length > 0) {
        andFilters.push(`or(${discOr.join(',')})`);
      }
    }

    let queryUrl = `${SUPABASE_URL}/rest/v1/jobs?select=*`;
    if (andFilters.length > 0) {
      queryUrl += `&and=(${andFilters.join(',')})`;
    }

    if (sortBy === 'company') {
      queryUrl += `&order=company.asc`;
    } else if (sortBy === 'match') {
      queryUrl += `&order=date_posted.desc`;
    } else {
      queryUrl += `&order=date_posted.desc`;
    }

    queryUrl += `&limit=${limit}&offset=${offset}`;

    const jobsRes = await fetch(queryUrl, { headers: SUPABASE_HEADERS });
    const jobsData = await jobsRes.json();
    const contentRange = jobsRes.headers.get('Content-Range') || '';
    const totalCount = parseInt(contentRange.split('/').pop() || '0') || 0;

    // Fetch match data if userId provided
    let matchesMap: Record<string, any> = {};
    let totalMatchedJobs = 0;
    if (userId) {
      const matchCountRes = await fetch(
        `${SUPABASE_URL}/rest/v1/job_matches?user_id=eq.${userId}&select=count`,
        { headers: SUPABASE_HEADERS }
      );
      const mRange = matchCountRes.headers.get('Content-Range') || '';
      totalMatchedJobs = parseInt(mRange.split('/').pop() || '0') || 0;

      if (jobsData.length > 0) {
        const jobIds = jobsData.map((j: any) => j.id).join(',');
        const matchesRes = await fetch(
          `${SUPABASE_URL}/rest/v1/job_matches?user_id=eq.${userId}&job_id=in.(${jobIds})`,
          { headers: SUPABASE_HEADERS }
        );
        if (matchesRes.ok || matchesRes.status === 206) {
          const matchesData = await matchesRes.json();
          matchesData.forEach((m: any) => { matchesMap[m.job_id] = m; });
        }
      }
    }

    /**
     * Many jobs in the DB have:
     *   - company = "" or "Unknown" (raw scraped data)
     *   - title = "CompanyName: Actual Job Title" (company embedded)
     *
     * This helper:
     *   1. If company is blank/Unknown AND title contains ":", extract company from prefix
     *   2. Strip the company prefix from the title so it's clean
     *   3. Convert ALL-CAPS titles to Title Case for readability
     */
    function resolveJobData(rawTitle: string, rawCompany: string): { title: string; company: string } {
      const isUnknown = !rawCompany || rawCompany.trim() === '' ||
        rawCompany.toLowerCase() === 'unknown' ||
        rawCompany.toLowerCase() === 'n/a';

      let company = rawCompany?.trim() || '';
      let title = rawTitle?.trim() || '';

      // If company is unknown and title has "Company: Role" pattern, extract it
      if (isUnknown && title.includes(':')) {
        const colonIdx = title.indexOf(':');
        const possibleCompany = title.substring(0, colonIdx).trim();
        const possibleTitle = title.substring(colonIdx + 1).trim();

        // Only extract if the company part looks reasonable (not too long, not the whole sentence)
        if (possibleCompany.length > 1 && possibleCompany.length <= 60 && possibleTitle.length > 2) {
          company = possibleCompany;
          title = possibleTitle;
        }
      }

      // If company is still unknown but not empty, keep raw DB value
      if (isUnknown && !company) {
        company = rawCompany?.trim() || 'Unknown';
      }

      // If the title starts with the company name followed by ":" or " - ", strip it
      if (company && company !== 'Unknown') {
        const escapedCompany = company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const prefixPattern = new RegExp(`^${escapedCompany}\\s*[:\\-–—]\\s*`, 'i');
        if (prefixPattern.test(title)) {
          title = title.replace(prefixPattern, '').trim();
        }
      }

      // Convert ALL-CAPS title to Title Case (but preserve mixed-case words)
      const isAllCaps = title === title.toUpperCase() && /[A-Z]{4,}/.test(title);
      if (isAllCaps) {
        // Words that should stay lowercase
        const minorWords = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']);
        title = title.toLowerCase().replace(/\b\w+\b/g, (word, offset) => {
          if (offset === 0 || !minorWords.has(word)) {
            return word.charAt(0).toUpperCase() + word.slice(1);
          }
          return word;
        });
      }

      return { title, company };
    }

    const page = jobsData.map((job: any) => {
      const m = matchesMap[job.id];
      const { title, company } = resolveJobData(job.title, job.company);
      return {
        _id: job.id,
        title,
        company,
        location: job.location,
        url: job.url,
        active: job.active,
        datePosted: job.date_posted,
        remoteStatus: job.remote_status,
        experienceLevel: job.experience_level,
        employmentType: job.employment_type,
        sponsorsVisa: job.sponsors_visa,
        atsPlatform: job.ats_platform,
        description: job.description,
        isGroup: true,
        openingsCount: 1,
        newestPostingDate: job.date_posted,
        oldestPostingDate: job.date_posted,
        match: m ? {
          matchScore: m.match_score,
          fitReasons: typeof m.fit_reasons === 'string' ? JSON.parse(m.fit_reasons) : (m.fit_reasons || []),
          missingSkills: typeof m.missing_skills === 'string' ? JSON.parse(m.missing_skills) : (m.missing_skills || []),
          difficulty: m.difficulty
        } : undefined,
        maxMatchScore: m?.match_score,
        allOpenings: [{
          _id: job.id, title, company,
          location: job.location, url: job.url, active: job.active,
          datePosted: job.date_posted, remoteStatus: job.remote_status,
          experienceLevel: job.experience_level, employmentType: job.employment_type,
          sponsorsVisa: job.sponsors_visa,
          match: m ? { matchScore: m.match_score } : undefined
        }]
      };
    });


    const nextOffset = offset + jobsData.length;
    return NextResponse.json({
      page,
      isDone: jobsData.length < limit || nextOffset >= totalCount,
      continueCursor: nextOffset >= totalCount ? '' : String(nextOffset),
      totalActiveJobs: totalCount,
      totalMatchedJobs,
      totalCount
    });
  } catch (err: any) {
    console.error('Jobs list API error:', err);
    return NextResponse.json({ page: [], isDone: true, continueCursor: '', totalActiveJobs: 0, totalMatchedJobs: 0, totalCount: 0 }, { status: 500 });
  }
}
