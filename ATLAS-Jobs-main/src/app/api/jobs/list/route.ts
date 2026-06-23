import { NextRequest, NextResponse } from 'next/server';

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

    let queryUrl = `${SUPABASE_URL}/rest/v1/jobs?select=*`;

    if (search) {
      queryUrl += `&or=(title.ilike.*${encodeURIComponent(search)}*,company.ilike.*${encodeURIComponent(search)}*)`;
    }
    if (remoteStatus) {
      const statuses = remoteStatus.split(',').map(s => s.toLowerCase());
      queryUrl += `&remote_status=in.(${statuses.join(',')})`;
    }
    if (atsPlatform) {
      queryUrl += `&ats_platform=in.(${atsPlatform})`;
    }
    if (sponsorsVisa === 'true') {
      queryUrl += `&sponsors_visa=eq.true`;
    }
    if (employmentType) {
      const types = employmentType.split(',');
      const typesOr: string[] = [];
      types.forEach(type => {
        if (type === 'Internship') typesOr.push('employment_type.eq.internship', 'experience_level.eq.intern');
        else if (type === 'New Grad') typesOr.push('experience_level.eq.entry');
        else if (type === 'Full-Time') typesOr.push('employment_type.eq.full-time');
        else if (type === 'Contract') typesOr.push('employment_type.eq.contract');
      });
      if (typesOr.length > 0) queryUrl += `&or=(${typesOr.join(',')})`;
    }

    if (sortBy === 'company') {
      queryUrl += `&order=company.asc`;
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

    const page = jobsData.map((job: any) => {
      const m = matchesMap[job.id];
      return {
        _id: job.id,
        title: job.title,
        company: job.company,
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
          _id: job.id, title: job.title, company: job.company,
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
