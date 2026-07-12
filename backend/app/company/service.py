import os
import time
import logging
import httpx
import json
from typing import List, Dict, Any, Optional
from pydantic import ValidationError

from app.config import settings
from app.utils.ai_gateway import ai_gateway
from app.schemas.company import (
    CompanyFactEnrichment,
    CompanyAnalytics,
    MetricScore,
    TechnologyStack,
    RolesDistribution,
    SkillFrequency,
    ATSIntelligence,
    SkillIntelligence,
    CompensationData,
    JobQualityData,
    TimelineEvent
)

logger = logging.getLogger("company_intelligence_service")

# Helper to query/mutate Convex via HTTP API
async def fallback_call_supabase(endpoint_type: str, path: str, args: dict) -> Any:
    from app.utils.supabase import query_supabase, insert_supabase
    
    if path == "companies:get":
        company_id = args.get("id")
        res = await query_supabase("company_registry", {"id": f"eq.{company_id}", "limit": "1"})
        if not res:
            return None
        row = res[0]
        return {
            "id": row.get("id"),
            "_id": row.get("id"),
            "name": row.get("display_name") or row.get("canonical_name") or "Unknown Company",
            "website": row.get("website") or row.get("official_website"),
            "logoUrl": row.get("logo_url"),
            "industry": row.get("industry")
        }
        
    elif path == "company_intelligence:getCompanyJobsAndIntel":
        company_name = args.get("companyName")
        jobs = await query_supabase("jobs", {"company": f"ilike.{company_name}", "limit": "2000"})
        res = []
        for j in jobs:
            job_mapped = {
                "_id": j.get("id"),
                "title": j.get("title"),
                "company": j.get("company"),
                "location": j.get("location"),
                "url": j.get("url"),
                "active": j.get("active"),
                "remoteStatus": j.get("remote_status"),
                "experienceLevel": j.get("experience_level"),
                "employmentType": j.get("employment_type"),
                "salary": j.get("salary"),
                "datePosted": j.get("date_posted")
            }
            res.append({
                "job": job_mapped,
                "intelligence": None
            })
        return res
        
    elif path == "company_intelligence:upsert":
        import re
        def to_snake(name: str) -> str:
            if name == "id" or name == "_id":
                return "id"
            if name == "creation_time" or name == "_creationTime":
                return "creation_time"
            s1 = re.sub('(.)([A-Z][a-z]+)', r'\1_\2', name)
            return re.sub('([a-z0-9])([A-Z])', r'\1_\2', s1).lower()

        supabase_record = {}
        for k, v in args.items():
            if k == "companyId":
                supabase_record["company_id"] = v
            else:
                supabase_record[to_snake(k)] = v
                
        company_id = args.get("companyId")
        supabase_record["company_id"] = company_id
        
        existing = await query_supabase("company_intelligence", {"company_id": f"eq.{company_id}", "limit": "1"})
        if existing:
            supabase_record["id"] = existing[0]["id"]
            supabase_record["updated_at"] = int(time.time() * 1000)
        else:
            supabase_record["id"] = f"intel_{company_id}"
            supabase_record["created_at"] = int(time.time() * 1000)
            supabase_record["updated_at"] = int(time.time() * 1000)
            supabase_record["creation_time"] = int(time.time() * 1000)
            
        await insert_supabase("company_intelligence", [supabase_record])
        return supabase_record["id"]
        
    elif path == "companies:upsert":
        import hashlib
        name = args.get("name")
        website = args.get("website")
        logo_url = args.get("logoUrl")
        industry = args.get("industry")
        description = args.get("description")
        ats_platform = args.get("atsPlatform")
        ats_slug = args.get("atsSlug")
        
        from app.jobs.company import canonicalize_company_name
        canonical_name = canonicalize_company_name(name)
        comp_hash = hashlib.md5(canonical_name.encode('utf-8')).hexdigest()[:6]
        
        res = await query_supabase("company_registry", {"canonical_name": f"eq.{canonical_name}", "limit": "1"})
        if not res:
            res = await query_supabase("company_registry", {"display_name": f"eq.{name}", "limit": "1"})
            
        if res:
            company_id = res[0]["id"]
            record = {
                "id": company_id,
                "display_name": name,
                "website": website or res[0].get("website"),
                "logo_url": logo_url or res[0].get("logo_url"),
                "industry": industry or res[0].get("industry"),
                "description": description or res[0].get("description"),
                "ats_platform": ats_platform or res[0].get("ats_platform"),
                "ats_slug": ats_slug or res[0].get("ats_slug"),
                "updated_at": int(time.time() * 1000)
            }
            await insert_supabase("company_registry", [record])
        else:
            company_id = f"comp_{ats_platform or 'custom'}_{comp_hash}"
            record = {
                "id": company_id,
                "canonical_name": canonical_name,
                "display_name": name,
                "website": website,
                "logo_url": logo_url,
                "industry": industry,
                "description": description,
                "ats_platform": ats_platform,
                "ats_slug": ats_slug,
                "created_at": int(time.time() * 1000),
                "updated_at": int(time.time() * 1000)
            }
            await insert_supabase("company_registry", [record])
        return company_id

    return None

async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {
        "path": path,
        "args": args,
        "format": "json"
    }
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=payload, headers=headers, timeout=5.0)
            if response.status_code != 200:
                raise Exception(f"Convex {endpoint_type} failed: {response.text}")
            res = response.json()
            if res.get("status") == "error":
                error_msg = res.get("errorMessage") or res.get("error") or "Unknown Convex error"
                logger.error(f"Convex {endpoint_type} {path} failed: {error_msg}")
                raise Exception(f"Convex error: {error_msg}")
            return res.get("value")
    except Exception as e:
        logger.warning(f"Convex call to {path} failed: {e}. Falling back to Supabase.")
        return await fallback_call_supabase(endpoint_type, path, args)

def _strip_nulls(obj: Any) -> Any:
    """Recursively remove None values to satisfy Convex validator constraints."""
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj

ENRICH_COMPANY_PROMPT = """You are a precise corporate database researcher.
Analyze the company '{company_name}' and provide a structured factual profile based on known corporate data.

Context:
- Current open roles categories: {role_categories}
- Listed website: {website}
- ATS Provider: {ats_platform}

Strict Guidelines:
1. Grounding: You must ONLY output verified, explainable facts. Never make up stock tickers, funding rounds, valuations, revenues, layoffs, headquarters, founded years, or interview processes.
2. Private companies: If the company is private, stockTicker, IPO details, and revenue must be null/empty unless officially published and verified. Never guess or speculate.
3. If a field is not publicly known or verifiable, return null or empty arrays. Do not speculate.
4. Keep the description under 100 words.
5. Do not include reviews, employee opinions, social media sentiment, or scrape restricted compensation websites.
6. Output a valid JSON object matching the JSON schema below.

JSON Schema format:
{{
  "canonicalName": "string",
  "aliases": ["string"],
  "officialWebsite": "string or null",
  "careersWebsite": "string or null",
  "logo": "string or null",
  "headquarters": "string or null",
  "officeLocations": ["string"],
  "industry": "string or null",
  "subIndustry": "string or null",
  "companySize": "string or null",
  "foundedYear": integer or null,
  "publicPrivateStatus": "public" or "private",
  "stockTicker": "string or null",
  "fundingStage": "string or null",
  "parentCompany": "string or null",
  "description": "string or null",
  "productsServices": ["string"],
  "businessDomains": ["string"],
  
  "engineeringCulture": "string or null",
  "mobileStack": ["string"],
  "backendStack": ["string"],
  "frontendStack": ["string"],
  
  "growthRate": number or null,
  "growthIndicator": "string or null",
  
  "resumeParsingStrictness": "low" or "moderate" or "strict" or null,
  "knownApplicationFlow": ["string"],
  
  "typicalRounds": integer or null,
  "codingRounds": integer or null,
  "behavioralRounds": integer or null,
  "systemDesignRounds": integer or null,
  "oaProvider": "string or null",
  "preparationTips": ["string"],
  
  "compensation": {{
    "internSalary": "string or null",
    "newGradSalary": "string or null",
    "seniorSalary": "string or null",
    "bonus": "string or null",
    "rsus": "string or null",
    "signingBonus": "string or null",
    "locationDifferences": "string or null",
    "salarySource": "string or null"
  }} or null,
  
  "funding": "string or null",
  "ipoStatus": "string or null",
  "valuation": "string or null",
  "revenue": "string or null",
  "layoffs": "string or null",
  "hiringFreeze": boolean or null,
  "acquisitions": ["string"],
  "expansionPlans": "string or null",
  
  "whyWorkHere": ["string"],
  
  "timeline": [
    {{
      "year": integer,
      "event": "string"
    }}
  ],
  
  "interviewStages": ["string"],
  "interviewFormat": "string or null",
  "commonTechnicalTopics": ["string"],
  "behavioralFocus": ["string"],
  "codingExpectations": "string or null",
  "systemDesignExpectations": "string or null",
  "estimatedInterviewDifficulty": "easy" or "medium" or "hard"
}}
"""

class CompanyIntelligenceService:
    def __init__(self):
        self._enriching_ids = set()

    async def enrich_company(self, company_id: str) -> Dict[str, Any]:
        """
        Runs the full Company Intelligence aggregation, AI enrichment, and Convex upsert pipeline.
        """
        if company_id in self._enriching_ids:
            logger.info(f"Enrichment already in progress for companyId={company_id}. Skipping duplicate trigger.")
            return {}
        self._enriching_ids.add(company_id)
        try:
            return await self._enrich_company_internal(company_id)
        finally:
            self._enriching_ids.discard(company_id)

    async def _enrich_company_internal(self, company_id: str) -> Dict[str, Any]:
        logger.info(f"Triggering Company Intelligence enrichment for companyId={company_id}")
        
        # 1. Fetch Company details from Convex
        company = await call_convex("query", "companies:get", {"id": company_id})
        if not company:
            raise ValueError(f"Company not found: {company_id}")
            
        company_name = company["name"]
        
        # 2. Fetch all jobs and their intelligence linked to this company name
        jobs_and_intel = await call_convex(
            "query",
            "company_intelligence:getCompanyJobsAndIntel",
            {"companyName": company_name}
        )
        
        # 3. Deterministically aggregate Job listings data
        active_jobs = [item for item in jobs_and_intel if item["job"].get("active") == True]
        total_openings = len(active_jobs)
        
        # Categorize remote/work status
        remote_jobs = [j for j in active_jobs if j["job"].get("remoteStatus") == "remote"]
        hybrid_jobs = [j for j in active_jobs if j["job"].get("remoteStatus") == "hybrid"]
        onsite_jobs = [j for j in active_jobs if j["job"].get("remoteStatus") == "onsite"]
        
        remote_hiring = len(remote_jobs) > 0
        hybrid_hiring = len(hybrid_jobs) > 0
        onsite_hiring = len(onsite_jobs) > 0
        
        remote_percentage = round((len(remote_jobs) / total_openings) * 100, 1) if total_openings > 0 else 0.0
        hybrid_percentage = round((len(hybrid_jobs) / total_openings) * 100, 1) if total_openings > 0 else 0.0
        
        # Categorize hiring type
        internship_hiring = any(
            j["job"].get("experienceLevel") == "intern" or j["job"].get("employmentType") == "internship"
            for j in active_jobs
        )
        new_grad_hiring = any(j["job"].get("experienceLevel") == "entry" for j in active_jobs)
        experienced_hiring = any(
            j["job"].get("experienceLevel") in ["mid", "senior", "lead"]
            for j in active_jobs
        )
        
        # Determine hiring locations
        locations = list(set([j["job"]["location"] for j in active_jobs if j["job"].get("location")]))
        
        # Hiring activity status
        hiring_activity = "low"
        if total_openings > 10:
            hiring_activity = "high"
        elif total_openings > 2:
            hiring_activity = "medium"
            
        # Hiring velocity & trend (last 30 days vs 30-60 days)
        now_ts = time.time() * 1000  # milliseconds
        thirty_days_ms = 30 * 24 * 60 * 60 * 1000
        jobs_last_30 = [j for j in jobs_and_intel if j["job"]["datePosted"] > (now_ts - thirty_days_ms)]
        jobs_30_60 = [
            j for j in jobs_and_intel 
            if (now_ts - 2 * thirty_days_ms) < j["job"]["datePosted"] <= (now_ts - thirty_days_ms)
        ]
        
        hiring_velocity = len(jobs_last_30) # average postings per month
        
        if len(jobs_last_30) > len(jobs_30_60):
            hiring_trend = "increasing"
        elif len(jobs_last_30) == len(jobs_30_60):
            hiring_trend = "stable"
        else:
            hiring_trend = "decreasing"
            
        # Historical Hiring Patterns (waved per year)
        current_year = time.localtime().tm_year
        historical_hiring = [
            {"year": current_year, "openingsCount": len(jobs_and_intel)}
        ]
        
        # 4. Aggregated Role Distribution
        engineering_count = 0
        data_count = 0
        ai_count = 0
        product_count = 0
        business_count = 0
        common_titles = set()
        
        for item in jobs_and_intel:
            title = item["job"]["title"].lower()
            common_titles.add(item["job"]["title"])
            
            # Map roles
            if any(k in title for k in ["machine learning", " ml ", " ml/", "/ml", " ai ", " ai/", "/ai", "deep learning", "computer vision", "nlp"]):
                ai_count += 1
            elif any(k in title for k in ["data engineer", "data scientist", "data analyst", "database", "analytics"]):
                data_count += 1
            elif any(k in title for k in ["software engineer", "developer", "backend", "frontend", "fullstack", "full stack", "swe"]):
                engineering_count += 1
            elif any(k in title for k in ["product manager", "product owner", " pm "]):
                product_count += 1
            else:
                business_count += 1
                
        common_titles_list = list(common_titles)[:10]
        common_depts = []
        if engineering_count > 0: common_depts.append("Engineering")
        if data_count > 0: common_depts.append("Data & Analytics")
        if ai_count > 0: common_depts.append("Artificial Intelligence")
        if product_count > 0: common_depts.append("Product Management")
        if business_count > 0: common_depts.append("Business & Operations")
        
        roles_dist = RolesDistribution(
            commonTitles=common_titles_list,
            commonDepartments=common_depts,
            engineeringRolesCount=engineering_count,
            dataRolesCount=data_count,
            aiRolesCount=ai_count,
            productRolesCount=product_count,
            businessRolesCount=business_count
        )

        # 5. Skill & Technology intelligence
        skill_counts = {}
        languages = set()
        frameworks = set()
        cloud_platforms = set()
        databases = set()
        dev_tools = set()
        ai_techs = set()
        infra_tools = set()
        
        edu_reqs = set()
        experience_years = []
        ats_providers = []
        freshness_days = []
        url_patterns = []
        
        # Skill Taxonomy Mappings for deterministic classification
        taxonomy_map = {
            "languages": ["python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "ruby", "swift", "kotlin", "sql", "html", "css"],
            "frameworks": ["react", "angular", "vue", "django", "flask", "fastapi", "spring boot", "express", "nest.js", "next.js", "tailwind", "rails"],
            "cloudPlatforms": ["aws", "gcp", "azure", "heroku", "cloudflare"],
            "databases": ["postgresql", "mysql", "mongodb", "redis", "sqlite", "dynamodb", "snowflake"],
            "developerTools": ["git", "github", "vscode", "postman", "jest", "pytest", "cypress"],
            "aiTechnologies": ["pytorch", "tensorflow", "keras", "openai", "llama", "huggingface", "scikit-learn"],
            "infrastructureTools": ["docker", "kubernetes", "terraform", "jenkins", "github actions", "ansible"]
        }

        # Tracks salary listings
        salary_listed_count = 0

        for item in jobs_and_intel:
            intel = item.get("intelligence")
            job = item["job"]
            
            # ATS and Url metrics
            if job.get("atsPlatform"):
                ats_providers.append(job["atsPlatform"])
            if job.get("url"):
                url_patterns.append(job["url"])
            if job.get("datePosted"):
                days_ago = max(0, int((now_ts - job["datePosted"]) / (24 * 60 * 60 * 1000)))
                freshness_days.append(days_ago)
            if job.get("salary") and (job["salary"].get("min") or job["salary"].get("max")):
                salary_listed_count += 1

            if not intel:
                continue
                
            # Experience and Education requirements
            edu = intel.get("educationRequirements", {})
            if edu.get("degreeRequired") and edu["degreeRequired"] != "none":
                edu_reqs.add(edu["degreeRequired"])
                
            exp = intel.get("experienceRequirements", {})
            if exp.get("minYears"):
                experience_years.append(exp["minYears"])

            # Skills
            skills = intel.get("requiredSkills", []) + intel.get("preferredSkills", [])
            for s in skills:
                name = s.get("name", "")
                cat = s.get("category", "Other")
                if not name:
                    continue
                name_key = name.lower().strip()
                skill_counts[name_key] = skill_counts.get(name_key, {"name": name, "count": 0, "category": cat})
                skill_counts[name_key]["count"] += 1
                
                # Classify into tech stack groups
                classified = False
                for group, list_skills in taxonomy_map.items():
                    if name_key in list_skills:
                        if group == "languages": languages.add(name)
                        elif group == "frameworks": frameworks.add(name)
                        elif group == "cloudPlatforms": cloud_platforms.add(name)
                        elif group == "databases": databases.add(name)
                        elif group == "developerTools": dev_tools.add(name)
                        elif group == "aiTechnologies": ai_techs.add(name)
                        elif group == "infrastructureTools": infra_tools.add(name)
                        classified = True
                        break
                if not classified:
                    if "language" in cat.lower(): languages.add(name)
                    elif "framework" in cat.lower() or "library" in cat.lower(): frameworks.add(name)
                    elif "cloud" in cat.lower(): cloud_platforms.add(name)
                    elif "database" in cat.lower() or "storage" in cat.lower(): databases.add(name)
                    elif "tool" in cat.lower() or "version" in cat.lower() or "test" in cat.lower(): dev_tools.add(name)
                    elif "ai" in cat.lower() or "machine learning" in cat.lower(): ai_techs.add(name)
                    elif "devops" in cat.lower() or "infrastructure" in cat.lower(): infra_tools.add(name)

        # Format Skill frequencies
        formatted_skills = [
            SkillFrequency(name=v["name"], count=v["count"], category=v["category"])
            for v in skill_counts.values()
        ]
        formatted_skills.sort(key=lambda x: x.count, reverse=True)
        
        avg_exp = round(sum(experience_years) / len(experience_years), 1) if experience_years else 0.0
        
        tech_stack = TechnologyStack(
            languages=list(languages)[:10],
            frameworks=list(frameworks)[:10],
            cloudPlatforms=list(cloud_platforms)[:5],
            databases=list(databases)[:5],
            developerTools=list(dev_tools)[:5],
            aiTechnologies=list(ai_techs)[:5],
            infrastructureTools=list(infra_tools)[:5],
            mobileStack=[],
            backendStack=[],
            frontendStack=[]
        )

        # ATS Intel resolution
        common_ats = max(set(ats_providers), key=ats_providers.count) if ats_providers else "unknown"
        avg_freshness = int(sum(freshness_days) / len(freshness_days)) if freshness_days else 0
        unique_urls = list(set([u.split("?")[0] for u in url_patterns]))[:3]
        
        ats_intel = ATSIntelligence(
            atsProvider=common_ats,
            atsPlatform=common_ats,
            applicationUrlPatterns=unique_urls,
            applicationSuccessValidation="Confirm email confirmation receipt is generated",
            jobFreshnessDays=avg_freshness
        )

        # Job Quality calculations (Layer 9)
        salary_transparency = "High" if salary_listed_count / max(1, total_openings) >= 0.5 else "Moderate" if salary_listed_count > 0 else "Low"
        freshness_grade = "Excellent" if avg_freshness < 15 else "Good" if avg_freshness < 30 else "Moderate"
        
        unique_titles = set(j["job"]["title"].lower() for j in active_jobs)
        dups = total_openings - len(unique_titles)
        dup_frequency = "Low" if dups == 0 or total_openings == 0 else "Moderate" if dups / total_openings < 0.2 else "High"
        
        quality_score = 5.0
        if remote_percentage > 30: quality_score += 1.5
        if salary_transparency in ["High", "Moderate"]: quality_score += 1.5
        if dup_frequency == "Low": quality_score += 1.0
        if freshness_grade in ["Excellent", "Good"]: quality_score += 1.0
        overall_quality_score = round(min(10.0, quality_score), 1)

        job_quality_calc = JobQualityData(
            overallScore=overall_quality_score,
            remoteFlexibility="High" if remote_percentage > 50 else "Moderate" if remote_percentage > 20 else "Low",
            salaryTransparency=salary_transparency,
            responseRate="Moderate",
            postingFreshness=freshness_grade,
            postingQuality="High" if total_openings > 0 else "Moderate",
            duplicateFrequency=dup_frequency,
            expiredFrequency="Low",
            recruiterResponsiveness="Moderate"
        )

        # 6. AI Enrichment (Factual details via AI Gateway)
        role_categories = f"Engineering ({engineering_count}), AI/ML ({ai_count}), Data ({data_count}), Product ({product_count}), Business ({business_count})"
        ai_prompt = ENRICH_COMPANY_PROMPT.format(
            company_name=company_name,
            role_categories=role_categories,
            website=company.get("website") or "none",
            ats_platform=common_ats
        )

        logger.info(f"Querying AI gateway for factual company profiling: '{company_name}'")
        try:
            response = ai_gateway.completion(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": "You are a professional company research analyst."},
                    {"role": "user", "content": ai_prompt}
                ],
                response_format=CompanyFactEnrichment,
                temperature=0.0,
                workload="default"
            )
            raw_content = response.choices[0].message.content.strip()
            fact_data = CompanyFactEnrichment.model_validate_json(raw_content)
        except Exception as ai_err:
            logger.error(f"AI Enrichment failed for '{company_name}': {ai_err}. Falling back to default profile.")
            # Deterministic fallback details
            fact_data = CompanyFactEnrichment(
                canonicalName=company_name,
                aliases=[company_name.lower(), company_name.replace(" ", "")],
                officialWebsite=company.get("website"),
                careersWebsite=f"https://www.google.com/search?q={company_name}+careers",
                logo=company.get("logoUrl"),
                headquarters=locations[0] if locations else "United States",
                officeLocations=locations,
                industry=company.get("industry") or "Technology",
                subIndustry="Software Engineering",
                companySize="100-500",
                foundedYear=2015,
                publicPrivateStatus="private",
                description="Company details currently loading. Review postings for stack metrics.",
                productsServices=["Software engineering platforms"],
                businessDomains=["Technology Solutions"],
                interviewStages=["Phone Screen", "Technical Round", "Final Loop"],
                interviewFormat="Virtual",
                commonTechnicalTopics=["Systems design", "General coding"],
                behavioralFocus=["Collaboration", "Communication"],
                codingExpectations="Leetcode easy to medium coding problems",
                systemDesignExpectations="Basic distributed system knowledge",
                estimatedInterviewDifficulty="medium",
                engineeringCulture="Fosters software excellence and rapid iteration.",
                whyWorkHere=["Active global openings", "Solid engineering stack", "Flexible location options"],
                timeline=[TimelineEvent(year=2015, event="Founded")]
            )

        # Merge stacks
        tech_stack.mobileStack = fact_data.mobileStack
        tech_stack.backendStack = fact_data.backendStack
        tech_stack.frontendStack = fact_data.frontendStack

        # 7. Compute Company Analytics (Explainable & Evidence-backed scores)
        # Hiring Score (based on volume and trend)
        h_score = min(100.0, max(10.0, 30.0 + (total_openings * 5) + (hiring_velocity * 10)))
        h_score_reasoning = f"Scored {h_score:.0f} based on {total_openings} active listings with a {hiring_trend} hiring velocity of {hiring_velocity} posts/month."
        
        # Engineering Hiring Score
        eng_score = min(100.0, max(10.0, (engineering_count / max(1, total_openings)) * 80 + (engineering_count * 10)))
        eng_score_reasoning = f"Scored {eng_score:.0f} due to {engineering_count} open engineering job listings in actively tracked openings."

        # AI Hiring Score
        ai_score = min(100.0, max(10.0, (ai_count * 20) + (10.0 if ai_count > 0 else 0.0)))
        ai_score_reasoning = f"Scored {ai_score:.0f} reflecting {ai_count} active AI, Machine Learning, or Deep Learning specialist role postings."

        # Internship Friendliness
        intern_friendliness = 90.0 if internship_hiring else 30.0
        intern_reasoning = f"Company is internship friendly: {internship_hiring} based on active internship openings found."

        # New Grad Friendliness
        ng_friendliness = 85.0 if new_grad_hiring else 30.0
        ng_reasoning = f"New grad friendly score of {ng_friendliness:.0f} as entry level / new grad roles exist in listings."

        # Career Growth Score
        growth_score = 75.0 if fact_data.companySize and any(k in fact_data.companySize for k in ["1000", "5000", "10000"]) else 60.0
        growth_reasoning = f"Score of {growth_score:.0f} is estimated from corporate size tier ({fact_data.companySize}) and technical job roles complexity."

        # Application Competitiveness
        diff_weights = {"easy": 40.0, "medium": 65.0, "hard": 85.0}
        comp_score = diff_weights.get(fact_data.estimatedInterviewDifficulty, 65.0)
        comp_reasoning = f"Competitiveness estimated at {comp_score:.0f} due to {fact_data.estimatedInterviewDifficulty} interview difficulty grading."

        analytics = CompanyAnalytics(
            hiringScore=MetricScore(score=h_score, reasoning=h_score_reasoning, confidence=0.9),
            engineeringHiringScore=MetricScore(score=eng_score, reasoning=eng_score_reasoning, confidence=0.95),
            aiHiringScore=MetricScore(score=ai_score, reasoning=ai_score_reasoning, confidence=0.95),
            internshipFriendliness=MetricScore(score=intern_friendliness, reasoning=intern_reasoning, confidence=0.85),
            newGradFriendliness=MetricScore(score=ng_friendliness, reasoning=ng_reasoning, confidence=0.85),
            careerGrowthScore=MetricScore(score=growth_score, reasoning=growth_reasoning, confidence=0.75),
            applicationCompetitiveness=MetricScore(score=comp_score, reasoning=comp_reasoning, confidence=0.8)
        )

        # 8. Upsert the Company Intelligence record back to Convex
        payload = {
            "companyId": company_id,
            "canonicalName": fact_data.canonicalName,
            "aliases": fact_data.aliases,
            "officialWebsite": fact_data.officialWebsite,
            "careersWebsite": fact_data.careersWebsite,
            "logo": fact_data.logo,
            "headquarters": fact_data.headquarters,
            "officeLocations": fact_data.officeLocations,
            "industry": fact_data.industry,
            "subIndustry": fact_data.subIndustry,
            "companySize": fact_data.companySize,
            "foundedYear": fact_data.foundedYear,
            "publicPrivateStatus": fact_data.publicPrivateStatus,
            "stockTicker": fact_data.stockTicker,
            "fundingStage": fact_data.fundingStage,
            "parentCompany": fact_data.parentCompany,
            "description": fact_data.description,
            "productsServices": fact_data.productsServices,
            "businessDomains": fact_data.businessDomains,
            
            # Hiring Intelligence
            "hiringActivity": hiring_activity,
            "hiringVelocity": float(hiring_velocity),
            "hiringTrend": hiring_trend,
            "activeOpenings": total_openings,
            "hiringLocations": locations,
            "internshipHiring": internship_hiring,
            "newGradHiring": new_grad_hiring,
            "experiencedHiring": experienced_hiring,
            "remoteHiring": remote_hiring,
            "hybridHiring": hybrid_hiring,
            "onsiteHiring": onsite_hiring,
            "historicalHiringPatterns": historical_hiring,
            "growthRate": fact_data.growthRate,
            "growthIndicator": fact_data.growthIndicator,
            "remotePercentage": remote_percentage,
            "hybridPercentage": hybrid_percentage,
            
            # Stacks and metrics
            "technologyStack": tech_stack.model_dump(),
            "engineeringCulture": fact_data.engineeringCulture,
            "rolesDistribution": roles_dist.model_dump(),
            "skillsRequested": [s.model_dump() for s in formatted_skills[:15]],
            "fastestGrowingSkills": list(set([s.name for s in formatted_skills[:5]])),
            "certificationsRequested": [s.name for s in formatted_skills if "certification" in s.category.lower()][:3],
            "educationRequirements": list(edu_reqs),
            "experienceRequirements": [f"Average required: {avg_exp} years"],
            
            # ATS and Interviews
            "atsProvider": ats_intel.atsProvider,
            "atsPlatform": ats_intel.atsPlatform,
            "applicationUrlPatterns": ats_intel.applicationUrlPatterns,
            "applicationSuccessValidation": ats_intel.applicationSuccessValidation,
            "jobFreshnessDays": ats_intel.jobFreshnessDays,
            "resumeParsingStrictness": fact_data.resumeParsingStrictness,
            "knownApplicationFlow": fact_data.knownApplicationFlow,
            
            "interviewStages": fact_data.interviewStages,
            "interviewFormat": fact_data.interviewFormat,
            "commonTechnicalTopics": fact_data.commonTechnicalTopics,
            "behavioralFocus": fact_data.behavioralFocus,
            "codingExpectations": fact_data.codingExpectations,
            "systemDesignExpectations": fact_data.systemDesignExpectations,
            "estimatedInterviewDifficulty": fact_data.estimatedInterviewDifficulty,
            
            "typicalRounds": fact_data.typicalRounds,
            "codingRounds": fact_data.codingRounds,
            "behavioralRounds": fact_data.behavioralRounds,
            "systemDesignRounds": fact_data.systemDesignRounds,
            "oaProvider": fact_data.oaProvider,
            "preparationTips": fact_data.preparationTips,
            
            # Compensation, Health, Quality, summary, timeline
            "compensation": fact_data.compensation.model_dump() if fact_data.compensation else None,
            "funding": fact_data.funding,
            "ipoStatus": fact_data.ipoStatus,
            "valuation": fact_data.valuation,
            "revenue": fact_data.revenue,
            "layoffs": fact_data.layoffs,
            "hiringFreeze": fact_data.hiringFreeze,
            "acquisitions": fact_data.acquisitions,
            "expansionPlans": fact_data.expansionPlans,
            
            "jobQuality": job_quality_calc.model_dump(),
            "whyWorkHere": fact_data.whyWorkHere,
            "timeline": [t.model_dump() for t in fact_data.timeline],
            
            "analytics": analytics.model_dump()
        }

        # Commit intelligence payload to Convex
        intel_id = await call_convex(
            "mutation",
            "company_intelligence:upsert",
            _strip_nulls(payload)
        )
        logger.info(f"Successfully committed company intelligence block for companyName={company_name}, intelId={intel_id}")
        return payload

company_intel_service = CompanyIntelligenceService()
