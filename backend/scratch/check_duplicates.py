import os
import json
from collections import defaultdict

SNAPSHOT_DIR = r"C:\Users\Navat\Downloads\ATLAS-Jobs-main\ATLAS-Jobs-main\snapshot"

def load_jsonl(table_name):
    file_path = os.path.join(SNAPSHOT_DIR, table_name, "documents.jsonl")
    if not os.path.exists(file_path):
        return []
    records = []
    with open(file_path, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                records.append(json.loads(line))
    return records

def check_duplicates():
    jobs = load_jsonl("jobs")
    job_desc = load_jsonl("job_descriptions")
    job_matches = load_jsonl("job_matches")
    job_intel = load_jsonl("job_intelligence")
    
    print(f"Total jobs: {len(jobs)}")
    
    # Check duplicate external_id
    ext_id_map = defaultdict(list)
    for j in jobs:
        ext_id_map[j["externalId"]].append(j)
        
    duplicates = {k: v for k, v in ext_id_map.items() if len(v) > 1}
    print(f"Number of duplicate external_ids: {len(duplicates)}")
    
    # Check references
    job_ids_in_desc = {d["jobId"] for d in job_desc}
    job_ids_in_matches = {m["jobId"] for m in job_matches}
    job_ids_in_intel = {i["jobId"] for i in job_intel}
    
    print(f"Total job_descriptions: {len(job_desc)}")
    print(f"Total job_matches: {len(job_matches)}")
    print(f"Total job_intelligence: {len(job_intel)}")
    
    referenced_ids_that_might_be_removed = []
    for ext_id, records in list(duplicates.items())[:10]:
        print(f"\nDuplicate externalId: {ext_id}")
        for r in records:
            j_id = r["_id"]
            in_desc = j_id in job_ids_in_desc
            in_matches = j_id in job_ids_in_matches
            in_intel = j_id in job_ids_in_intel
            print(f"  - Job ID: {j_id}, in_desc: {in_desc}, in_matches: {in_matches}, in_intel: {in_intel}")

if __name__ == "__main__":
    check_duplicates()
