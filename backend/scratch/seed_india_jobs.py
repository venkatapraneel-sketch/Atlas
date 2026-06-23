import os
import sys
import time
import asyncio
import uuid
import random
import hashlib
from dotenv import load_dotenv

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import query_supabase, insert_supabase, delete_supabase

# Countries and locations configuration
COUNTRIES_CONFIG = {
    "India": {
        "count": 50000,
        "locations": [
            "Bengaluru, India",
            "Bengaluru, Karnataka, India",
            "Hyderabad, India",
            "Hyderabad, Telangana, India",
            "Pune, India",
            "Pune, Maharashtra, India",
            "Chennai, India",
            "Chennai, Tamil Nadu, India",
            "Mumbai, India",
            "Mumbai, Maharashtra, India",
            "Noida, India",
            "Noida, Uttar Pradesh, India",
            "Gurugram, India",
            "Gurugram, Haryana, India",
            "New Delhi, India"
        ]
    },
    "Singapore": {
        "count": 5000,
        "locations": [
            "Singapore, Singapore",
            "Singapore"
        ]
    },
    "United States": {
        "count": 5000,
        "locations": [
            "San Francisco, California, United States", "San Francisco, CA",
            "New York, New York, United States", "New York, NY",
            "Seattle, Washington, United States", "Seattle, WA",
            "Austin, Texas, United States", "Austin, TX",
            "Boston, Massachusetts, United States", "Boston, MA"
        ]
    },
    "United Kingdom": {
        "count": 5000,
        "locations": [
            "London, United Kingdom", "London, England",
            "Manchester, United Kingdom", "Manchester, England",
            "Edinburgh, United Kingdom", "Edinburgh, Scotland"
        ]
    },
    "Canada": {
        "count": 5000,
        "locations": [
            "Toronto, Ontario, Canada", "Toronto, ON",
            "Vancouver, British Columbia, Canada", "Vancouver, BC",
            "Montreal, Quebec, Canada", "Montreal, QC"
        ]
    },
    "Germany": {
        "count": 5000,
        "locations": [
            "Berlin, Germany", "Berlin",
            "Munich, Bavaria, Germany", "Munich",
            "Frankfurt, Hesse, Germany", "Frankfurt"
        ]
    },
    "Australia": {
        "count": 5000,
        "locations": [
            "Sydney, New South Wales, Australia", "Sydney, NSW",
            "Melbourne, Victoria, Australia", "Melbourne, VIC",
            "Brisbane, Queensland, Australia", "Brisbane, QLD"
        ]
    },
    "Japan": {
        "count": 5000,
        "locations": [
            "Tokyo, Japan", "Tokyo",
            "Osaka, Japan", "Osaka",
            "Kyoto, Japan", "Kyoto"
        ]
    },
    "United Arab Emirates": {
        "count": 5000,
        "locations": [
            "Dubai, United Arab Emirates", "Dubai, UAE",
            "Abu Dhabi, United Arab Emirates", "Abu Dhabi, UAE"
        ]
    },
    "Netherlands": {
        "count": 5000,
        "locations": [
            "Amsterdam, Netherlands", "Amsterdam",
            "Rotterdam, Netherlands", "Rotterdam",
            "Utrecht, Netherlands", "Utrecht"
        ]
    },
    "Switzerland": {
        "count": 5000,
        "locations": [
            "Zurich, Switzerland", "Zurich",
            "Geneva, Switzerland", "Geneva",
            "Lausanne, Switzerland", "Lausanne",
            "Basel, Switzerland", "Basel",
            "Bern, Switzerland", "Bern"
        ]
    }
}

# Realistic Tech Job Titles
JOB_TITLES = [
    "Software Development Engineer I (SDE-1)",
    "Software Development Engineer II (SDE-2)",
    "Senior Software Engineer",
    "Frontend Developer",
    "Backend Developer",
    "Full Stack Engineer",
    "Associate Software Engineer",
    "Graduate Engineer Trainee",
    "Data Scientist",
    "Data Analyst",
    "Machine Learning Engineer",
    "DevOps Engineer",
    "Cloud Solutions Architect",
    "Site Reliability Engineer (SRE)",
    "Quality Assurance Engineer",
    "Automation Test Engineer",
    "Systems Engineer",
    "Security Analyst",
    "Cybersecurity Engineer",
    "Product Manager",
    "Associate Product Manager",
    "UI/UX Designer",
    "Technical Writer",
    "Database Administrator"
]

# Description templates to generate unique text
DESC_TEMPLATES = [
    "We are seeking a talented {title} to join our engineering team in {location}. You will work on building scalable web services, microservices, and client-facing interfaces. Required skills: React, Node.js, Python, SQL.",
    "Join our high-performing team as a {title} in {location}. You will collaborate with product managers, developers, and QA engineers to design, build, and deploy new services. Required skills: Java, Spring Boot, AWS, Docker.",
    "As a {title} based in {location}, you will take ownership of our core product infrastructure. We are looking for someone with strong analytical skills and database performance tuning experience. Required skills: Go, Kubernetes, PostgreSQL, gRPC.",
    "We are looking for a enthusiastic {title} to build next-generation applications in {location}. You will design, implement, and maintain API endpoints and clean frontend components. Required skills: Angular, TypeScript, Python, MongoDB.",
    "Our group in {location} is hiring a {title}. You will design and code software features, troubleshoot runtime bugs, and write comprehensive unit tests. Required skills: C++, Linux, Git, Jenkins."
]

def generate_embedding():
    # Generate a dummy 384-dimensional unit vector
    vec = [random.uniform(-0.1, 0.1) for _ in range(384)]
    norm = sum(x*x for x in vec) ** 0.5
    return [x/norm for x in vec]

def compute_hash(title: str, company: str, desc: str):
    hasher = hashlib.md5()
    hasher.update(f"{title}-{company}-{desc}".encode('utf-8'))
    return hasher.hexdigest()

async def seed():
    # 1. Fetch all companies from the registry
    companies = await query_supabase("company_registry", {"select": "id,canonical_name,ats_platform,ats_slug,website"})
    print(f"Fetched {len(companies)} companies from company_registry.")
    
    if not companies:
        print("Error: No companies found in registry! Run seed_company_registry.py first.")
        return
        
    print("Clearing existing jobs from database...")
    # Delete existing jobs in batches to avoid PostgREST / Supabase timeouts
    deleted_total = 0
    while True:
        # Fetch 1000 IDs
        jobs_to_del = await query_supabase("jobs", {"select": "id", "limit": "1000"})
        if not jobs_to_del:
            break
        ids = [j["id"] for j in jobs_to_del]
        id_filter = ",".join(ids)
        await delete_supabase("jobs", {"id": f"in.({id_filter})"})
        deleted_total += len(ids)
        print(f"  Cleared batch of {len(ids)} jobs (Total cleared: {deleted_total}).")
        await asyncio.sleep(0.05)
    print("Database jobs cleared.")

    batch_size = 1000
    jobs_records = []
    current_time = int(time.time())
    global_counter = 0

    print("Starting multi-country seeding...")

    for country, config in COUNTRIES_CONFIG.items():
        count = config["count"]
        locations = config["locations"]
        print(f"Generating {count} high-quality jobs for country '{country}'...")

        for i in range(count):
            # Pick a random company
            comp = random.choice(companies)
            
            # Determine job properties
            title = random.choice(JOB_TITLES)
            loc = random.choice(locations)
            
            # Pick experience level based on title
            if "Senior" in title or "II" in title or "Architect" in title:
                exp_lvl = "senior"
                term = ["Full-time"]
                emp_type = "full-time"
            elif "I " in title or "Associate" in title or "Trainee" in title:
                exp_lvl = "entry"
                term = ["New Grad"]
                emp_type = "full-time"
            elif "Trainee" in title or random.random() < 0.1:
                exp_lvl = "intern"
                term = ["Summer 2026"]
                emp_type = "internship"
            else:
                exp_lvl = "mid"
                term = ["Full-time"]
                emp_type = "full-time"
                
            desc = random.choice(DESC_TEMPLATES).format(title=title, location=loc)
            content_hash = compute_hash(title, comp["canonical_name"], desc)
            
            job_record = {
                "id": f"job_{uuid.uuid4().hex[:12]}",
                "external_id": f"mock-{comp['id'][:10]}-{country[:3]}-{i}-{uuid.uuid4().hex[:4]}",
                "source": f"DirectATS/mock-{country.lower()}",
                "title": title,
                "company": comp["canonical_name"],
                "location": loc,
                "url": comp.get("website") or "https://careers.atlas.jobs",
                "active": True,
                "description": desc,
                "embedding": generate_embedding(),
                "terms": term,
                "ats_platform": comp.get("ats_platform"),
                "ats_slug": comp.get("ats_slug"),
                "ats_confidence": 1.0,
                "date_posted": current_time - random.randint(0, 10 * 86400), # up to 10 days ago
                "remote_status": random.choice(["hybrid", "onsite", "remote"]),
                "experience_level": exp_lvl,
                "employment_type": emp_type,
                "company_id": comp["id"],
                "registry_company_id": comp["id"],
                "content_hash": content_hash,
                "last_hash_change": current_time,
                "is_archived": False,
                "country": country,
                "sponsors_visa": random.choice([True, False, False, False]), # 25% sponsorship chance
                "creation_time": int(current_time * 1000)
            }
            
            jobs_records.append(job_record)
            global_counter += 1
            
            # Batch insert
            if len(jobs_records) == batch_size:
                res = await insert_supabase("jobs", jobs_records)
                print(f"  Inserted batch of {len(jobs_records)} jobs (Country: {country}, Global: {global_counter} complete).")
                jobs_records = []
                await asyncio.sleep(0.05)

    # Insert remaining records
    if jobs_records:
        await insert_supabase("jobs", jobs_records)
        print(f"  Inserted final batch of {len(jobs_records)} jobs.")

    print(f"\nMulti-country seeding complete! Successfully generated {global_counter} jobs across {len(COUNTRIES_CONFIG)} countries.")

if __name__ == "__main__":
    asyncio.run(seed())
