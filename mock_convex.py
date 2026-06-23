import uuid
import time
import logging
import os
import httpx
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mock_convex")

# Load environment variables from backend/.env
def load_env():
    env_path = "backend/.env"
    if not os.path.exists(env_path):
        env_path = ".env"
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" in line:
                    k, v = line.split("=", 1)
                    os.environ[k.strip()] = v.strip()
        logger.info(f"Loaded environment variables from {env_path}")
    else:
        logger.warning("No backend/.env or .env file found!")

load_env()

async def get_internal_user_id(clerk_id: str) -> Optional[str]:
    if not clerk_id:
        return None
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        return None
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json"
    }
    url = f"{supabase_url}/rest/v1/users?clerk_id=eq.{clerk_id}&select=id&limit=1"
    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json()
                if data and len(data) > 0:
                    return data[0]["id"]
    except Exception as e:
        logger.error(f"Error getting internal user id for {clerk_id}: {e}")
    return None

async def resolve_user_from_resume(resume_id: str) -> tuple[Optional[str], Optional[str]]:
    """Returns (clerk_id, internal_user_id) for a given resume_id by querying Supabase."""
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key or not resume_id:
        return None, None
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json"
    }
    try:
        url = f"{supabase_url}/rest/v1/resumes?id=eq.{resume_id}&select=user_id&limit=1"
        async with httpx.AsyncClient() as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json()
                if data and len(data) > 0:
                    internal_user_id = data[0]["user_id"]
                    url_user = f"{supabase_url}/rest/v1/users?id=eq.{internal_user_id}&select=clerk_id&limit=1"
                    res_user = await client.get(url_user, headers=headers)
                    if res_user.status_code == 200:
                        data_user = res_user.json()
                        if data_user and len(data_user) > 0:
                            return data_user[0]["clerk_id"], internal_user_id
                    return None, internal_user_id
    except Exception as e:
        logger.error(f"Error resolving user from resume {resume_id}: {e}")
    return None, None

async def fetch_candidate_profile_from_supabase(user_id: str) -> Optional[dict]:
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key or not user_id:
        return None
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}"
    }
    url = f"{supabase_url}/rest/v1/candidate_profiles?user_id=eq.{user_id}&limit=1"
    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json()
                if data and len(data) > 0:
                    p = data[0]
                    import json
                    def parse_json(val):
                        if not val:
                            return None
                        try:
                            return json.loads(val)
                        except:
                            return val
                    return {
                        "_id": p.get("id"),
                        "clerkId": None,
                        "userId": p.get("user_id"),
                        "resumeId": p.get("resume_id"),
                        "summary": p.get("summary"),
                        "experienceYears": p.get("experience_years"),
                        "skills": parse_json(p.get("skills")),
                        "education": parse_json(p.get("education")),
                        "projects": parse_json(p.get("projects")),
                        "leadership": parse_json(p.get("leadership")),
                        "certifications": parse_json(p.get("certifications")),
                        "githubUrl": p.get("github_url"),
                        "linkedinUrl": p.get("linkedin_url"),
                        "portfolioUrl": p.get("portfolio_url"),
                        "leetcodeUrl": p.get("leetcode_url"),
                        "otherLinks": parse_json(p.get("other_links")),
                        "status": p.get("status"),
                        "metadata": parse_json(p.get("metadata")),
                        "createdAt": p.get("created_at")
                    }
    except Exception as e:
        logger.error(f"Error fetching candidate profile from Supabase: {e}")
    return None

async def upsert_candidate_profile_to_supabase(profile_record: dict):
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        return
    
    clerk_id = profile_record.get("clerkId")
    internal_user_id = profile_record.get("userId")
    
    if not internal_user_id and clerk_id:
        internal_user_id = await get_internal_user_id(clerk_id)
        
    if not internal_user_id:
        logger.error("Cannot upsert candidate profile to Supabase: missing internal user_id")
        return

    import json
    def json_or_none(val):
        if val is None:
            return None
        if isinstance(val, (dict, list)):
            return json.dumps(val)
        return val

    supabase_record = {
        "id": profile_record.get("_id"),
        "user_id": internal_user_id,
        "resume_id": profile_record.get("resumeId"),
        "summary": profile_record.get("summary"),
        "experience_years": profile_record.get("experienceYears"),
        "skills": json_or_none(profile_record.get("skills")),
        "education": json_or_none(profile_record.get("education")),
        "projects": json_or_none(profile_record.get("projects")),
        "leadership": json_or_none(profile_record.get("leadership")),
        "certifications": json_or_none(profile_record.get("certifications")),
        "github_url": profile_record.get("githubUrl"),
        "linkedin_url": profile_record.get("linkedinUrl"),
        "portfolio_url": profile_record.get("portfolioUrl"),
        "leetcode_url": profile_record.get("leetcodeUrl"),
        "other_links": json_or_none(profile_record.get("otherLinks")),
        "status": profile_record.get("status", "draft"),
        "metadata": json_or_none(profile_record.get("metadata")),
        "created_at": int(profile_record.get("createdAt", time.time() * 1000)),
        "creation_time": int(profile_record.get("createdAt", time.time() * 1000))
    }
    
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    
    url = f"{supabase_url}/rest/v1/candidate_profiles"
    try:
        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=[supabase_record], headers=headers)
            if res.status_code not in [200, 201]:
                logger.error(f"Failed to upsert candidate profile to Supabase: status={res.status_code}, response={res.text}")
            else:
                logger.info(f"Successfully upserted candidate profile to Supabase: {profile_record.get('_id')} for user {internal_user_id}")
    except Exception as e:
        logger.error(f"Error upserting candidate profile to Supabase: {e}")

async def upsert_resume_to_supabase(resume_record: dict):
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        return
    
    clerk_id = resume_record.get("clerkId")
    internal_user_id = await get_internal_user_id(clerk_id)
    if not internal_user_id:
        logger.error(f"Cannot upsert resume to Supabase: missing internal user_id for clerk_id={clerk_id}")
        return
        
    supabase_record = {
        "id": resume_record.get("_id"),
        "user_id": internal_user_id,
        "file_name": resume_record.get("fileName"),
        "raw_text": "",
        "file_storage_id": resume_record.get("fileStorageId"),
        "is_tailored": False,
        "status": resume_record.get("status", "processing"),
        "file_format": resume_record.get("fileFormat"),
        "created_at": int(resume_record.get("createdAt", time.time() * 1000)),
        "creation_time": int(resume_record.get("createdAt", time.time() * 1000))
    }
    
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    
    url = f"{supabase_url}/rest/v1/resumes"
    try:
        async with httpx.AsyncClient() as client:
            res = await client.post(url, json=[supabase_record], headers=headers)
            if res.status_code not in [200, 201]:
                logger.error(f"Failed to upsert resume to Supabase: status={res.status_code}, response={res.text}")
            else:
                logger.info(f"Successfully upserted resume to Supabase: {resume_record.get('_id')} for user {internal_user_id}")
    except Exception as e:
        logger.error(f"Error upserting resume to Supabase: {e}")

app = FastAPI(title="Convex Mock Server")

# Allow CORS from the Next.js app
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage emulating the Convex database & storage
storage_files: Dict[str, bytes] = {}
resumes: Dict[str, Dict[str, Any]] = {}
processing_jobs: Dict[str, Dict[str, Any]] = {}
profiles: Dict[str, Dict[str, Any]] = {}  # keyed by clerkId or profileId


@app.post("/api/storage/upload")
async def storage_upload(request: Request):
    try:
        body = await request.body()
        storage_id = f"storage_{uuid.uuid4().hex[:12]}"
        storage_files[storage_id] = body
        logger.info(f"Uploaded file of size {len(body)} bytes, storageId={storage_id}")
        return {"storageId": storage_id}
    except Exception as e:
        logger.error(f"Error in storage upload: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/storage/download")
async def storage_download(storageId: str):
    if storageId in storage_files:
        logger.info(f"Downloading file with storageId={storageId}, size={len(storage_files[storageId])} bytes")
        return Response(content=storage_files[storageId], media_type="application/octet-stream")
    logger.error(f"Storage file not found: {storageId}")
    raise HTTPException(status_code=404, detail="File not found")

@app.post("/api/query")
async def handle_query(request: Request):
    payload = await request.json()
    path = payload.get("path")
    args = payload.get("args") or {}
    if isinstance(args, str):
        args = {}
    logger.info(f"[Query] {path} with args: {args}")

    value = None

    if path == "resumes:get":
        resume_id = args.get("resumeId")
        value = resumes.get(resume_id)
    
    elif path == "resumes:getDownloadUrl":
        storage_id = args.get("storageId")
        value = f"http://127.0.0.1:3210/api/storage/download?storageId={storage_id}"
    
    elif path == "processingJobs:getLatestActiveJob":
        clerk_id = args.get("clerkId")
        job_type = args.get("jobType")
        active_jobs = [
            job for job in processing_jobs.values()
            if job.get("clerkId") == clerk_id and job.get("jobType") == job_type and job.get("status") in ["pending", "processing", "extracting"]
        ]
        if active_jobs:
            active_jobs.sort(key=lambda x: x.get("createdAt", 0), reverse=True)
            value = active_jobs[0]
        else:
            value = None
            
    elif path == "processingJobs:status":
        job_id = args.get("jobId")
        value = processing_jobs.get(job_id)
        
    elif path == "profiles:getDraft":
        clerk_id = args.get("clerkId")
        value = profiles.get(clerk_id)
        if not value and clerk_id:
            internal_user_id = await get_internal_user_id(clerk_id)
            if internal_user_id:
                value = await fetch_candidate_profile_from_supabase(internal_user_id)
                if value:
                    value["clerkId"] = clerk_id
                    profiles[clerk_id] = value
                    profiles[value["_id"]] = value
        
    elif path == "profiles:getVerified":
        clerk_id = args.get("clerkId")
        p = profiles.get(clerk_id)
        if not p and clerk_id:
            internal_user_id = await get_internal_user_id(clerk_id)
            if internal_user_id:
                p = await fetch_candidate_profile_from_supabase(internal_user_id)
                if p:
                    p["clerkId"] = clerk_id
                    profiles[clerk_id] = p
                    profiles[p["_id"]] = p
        if p and p.get("status") == "verified":
            value = p
        else:
            value = None
            
    elif path == "profiles:getByResumeId":
        resume_id = args.get("resumeId")
        for p in profiles.values():
            if p.get("resumeId") == resume_id:
                value = p
                break
        if not value and resume_id:
            clerk_id, internal_user_id = await resolve_user_from_resume(resume_id)
            if internal_user_id:
                value = await fetch_candidate_profile_from_supabase(internal_user_id)
                if value:
                    if clerk_id:
                        value["clerkId"] = clerk_id
                        profiles[clerk_id] = value
                    profiles[value["_id"]] = value
                
    elif path == "jobs:listActive":
        value = []
        
    elif path == "jobs:listAllActive":
        value = []
        
    elif path == "resumes:listAll":
        value = list(resumes.values())

    return {"status": "success", "value": value}

@app.post("/api/mutation")
async def handle_mutation(request: Request):
    payload = await request.json()
    path = payload.get("path")
    args = payload.get("args") or {}
    if isinstance(args, str):
        args = {}
    logger.info(f"[Mutation] {path} with args: {args}")

    value = None

    if path == "resumes:generateUploadUrl":
        value = "http://127.0.0.1:3210/api/storage/upload"
        
    elif path == "resumes:create":
        resume_id = f"resume_{uuid.uuid4().hex[:12]}"
        resume_record = {
            "_id": resume_id,
            "clerkId": args.get("clerkId"),
            "fileName": args.get("fileName"),
            "fileStorageId": args.get("fileStorageId"),
            "fileFormat": args.get("fileFormat"),
            "status": "processing",
            "createdAt": time.time() * 1000
        }
        resumes[resume_id] = resume_record
        
        # Sync immediately to Supabase
        await upsert_resume_to_supabase(resume_record)
        value = resume_id
        
    elif path == "processingJobs:create":
        job_id = f"job_{uuid.uuid4().hex[:12]}"
        job_record = {
            "_id": job_id,
            "clerkId": args.get("clerkId"),
            "jobType": args.get("jobType"),
            "status": args.get("status", "pending"),
            "targetId": args.get("targetId"),
            "createdAt": time.time() * 1000
        }
        processing_jobs[job_id] = job_record
        value = job_id
        
    elif path == "processingJobs:updateStatus":
        job_id = args.get("jobId")
        if job_id in processing_jobs:
            processing_jobs[job_id]["status"] = args.get("status")
            if "targetId" in args:
                processing_jobs[job_id]["targetId"] = args.get("targetId")
            if "error" in args:
                processing_jobs[job_id]["error"] = args.get("error")
            value = True
        else:
            value = False
            
    elif path == "profiles:createDraft":
        profile_id = f"profile_{uuid.uuid4().hex[:12]}"
        profile_record = args.get("profile", {})
        profile_record["_id"] = profile_id
        profile_record["resumeId"] = args.get("resumeId")
        profile_record["rawText"] = args.get("rawText")
        profile_record["status"] = "draft"
        profile_record["createdAt"] = time.time() * 1000
        
        resume_id = args.get("resumeId")
        clerk_id = None
        internal_user_id = None
        if resume_id in resumes:
            clerk_id = resumes[resume_id].get("clerkId")
            
        if not clerk_id:
            clerk_id, internal_user_id = await resolve_user_from_resume(resume_id)
            
        if clerk_id:
            profile_record["clerkId"] = clerk_id
            profiles[clerk_id] = profile_record
            
        if internal_user_id:
            profile_record["userId"] = internal_user_id
            
        profiles[profile_id] = profile_record
        
        # Sync immediately to Supabase
        await upsert_candidate_profile_to_supabase(profile_record)
        value = profile_id
        
    elif path == "profiles:updateDraft":
        clerk_id = args.get("clerkId")
        profile_id = args.get("profileId")
        target_profile = None
        if clerk_id and clerk_id in profiles:
            target_profile = profiles[clerk_id]
        elif profile_id:
            for p in profiles.values():
                if p.get("_id") == profile_id:
                    target_profile = p
                    break
                    
        if not target_profile and clerk_id:
            internal_user_id = await get_internal_user_id(clerk_id)
            if internal_user_id:
                target_profile = await fetch_candidate_profile_from_supabase(internal_user_id)
                
        if target_profile:
            update_data = args.get("profile")
            if not update_data:
                update_data = {k: v for k, v in args.items() if k not in ["profileId", "clerkId"]}
            
            target_profile.update(update_data)
            
            if clerk_id:
                target_profile["clerkId"] = clerk_id
                profiles[clerk_id] = target_profile
            profiles[target_profile["_id"]] = target_profile
            
            # Sync to Supabase
            await upsert_candidate_profile_to_supabase(target_profile)
            value = True
        else:
            value = False
            
    elif path == "profiles:verify":
        clerk_id = args.get("clerkId")
        profile_id = args.get("profileId")
        target_profile = None
        if clerk_id and clerk_id in profiles:
            target_profile = profiles[clerk_id]
        elif profile_id:
            for p in profiles.values():
                if p.get("_id") == profile_id:
                    target_profile = p
                    break
                    
        if not target_profile and clerk_id:
            internal_user_id = await get_internal_user_id(clerk_id)
            if internal_user_id:
                target_profile = await fetch_candidate_profile_from_supabase(internal_user_id)
                
        if target_profile:
            update_data = args.get("profile") or {}
            target_profile.update(update_data)
            target_profile["status"] = "verified"
            
            if clerk_id:
                target_profile["clerkId"] = clerk_id
                profiles[clerk_id] = target_profile
            profiles[target_profile["_id"]] = target_profile
            
            # Sync to Supabase
            await upsert_candidate_profile_to_supabase(target_profile)
            value = True
        else:
            value = False
            
    elif path == "career:updateOnboardingProfile":
        clerk_id = args.get("clerkId")
        if clerk_id:
            if clerk_id in profiles:
                profiles[clerk_id].update(args)
            else:
                profiles[clerk_id] = args
            value = True
        else:
            value = False
            
    elif path == "users:syncClerkUser":
        value = args.get("clerkId")

    return {"status": "success", "value": value}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=3210)
