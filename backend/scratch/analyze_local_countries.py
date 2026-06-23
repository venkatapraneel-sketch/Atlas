import os
import json

SUMMER_INTERNS_PATH = r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\Summer2026-Internships-dev\Summer2026-Internships-dev\.github\scripts\listings.json"
NEW_GRAD_PATH = r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\New-Grad-Positions-dev\New-Grad-Positions-dev\.github\scripts\listings.json"

US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI", "US", "USA"
}

US_EXPLICIT = {
    "NYC", "SF", "LA", "CALIFORNIA", "FLORIDA", "TEXAS", "ILLINOIS", "PENNSYLVANIA", "MASSACHUSETTS", "GEORGIA",
    "NORTH CAROLINA", "OHIO", "WASHINGTON", "MISSOURI", "TENNESSEE", "MARYLAND", "MICHIGAN", "COLORADO", "ARIZONA",
    "VIRGINIA", "WISCONSIN", "KANSAS", "SOUTH CAROLINA", "IOWA", "UTAH", "KENTUCKY", "MINNESOTA", "DELAWARE",
    "LOUISIANA", "ALABAMA", "RHODE ISLAND", "OREGON", "SOUTH DAKOTA", "WYOMING", "NEVADA", "MISSISSIPPI", "OKLAHOMA",
    "ARKANSAS", "WEST VIRGINIA", "IDAHO", "MAINE", "NORTH DAKOTA", "HAWAII", "VERMONT", "MONTANA", "NEBRASKA",
    "ALASKA", "NEW YORK", "DALLAS. TX", "PLANO TX", "BUFFALO NY", "D.C.", "CA", "FL", "CT", "PITTSBURGH PA", 
    "SEATTLE, W", "BERKELEY, M", "NASHUA, N", "SAN FRANCISCO"
}

CANADA_EXPLICIT = {
    "TORONTO, ON, CAN", "VANCOUVER, BC, CAN", "TORONTO, ON", "MONTREAL, QC, CAN", "KITCHENER-WATERLOO, ON",
    "MISSISSAUGA, ON", "KITCHENER, ON, CAN", "WINNIPEG, MB, CAN", "TORONTO, CAN", "VANCOUVER, BC", "VICTORIA, BC",
    "OTTAWA, ON", "CALGARY, AB", "VICTORIA, BC, CAN", "CALGARY, AB, CAN", "EDMONTON, AB, CAN", "MONTRAL, QC, CANADA",
    "KITCHENER-WATERLOO, ON"
}

UK_EXPLICIT = {
    "LONDON", "MALVERN, GB"
}

UAE_EXPLICIT = {
    "DUBAI - UNITED ARAB EMIRATES", "AL DHAFRA REGION - ABU DHABI - UNITED ARAB EMIRATES"
}

COUNTRIES = {
    "canada": "Canada",
    "united kingdom": "United Kingdom",
    "uk": "United Kingdom",
    "ireland": "Ireland",
    "germany": "Germany",
    "deutschland": "Germany",
    "india": "India",
    "singapore": "Singapore",
    "france": "France",
    "netherlands": "Netherlands",
    "sweden": "Sweden",
    "poland": "Poland",
    "switzerland": "Switzerland",
    "japan": "Japan",
    "australia": "Australia",
    "spain": "Spain",
    "italy": "Italy",
    "brazil": "Brazil",
    "mexico": "Mexico",
    "israel": "Israel",
    "denmark": "Denmark",
    "norway": "Norway",
    "finland": "Finland",
    "belgium": "Belgium",
    "austria": "Austria",
    "new zealand": "New Zealand",
    "south africa": "South Africa",
    "china": "China",
    "south korea": "South Korea",
    "taiwan": "Taiwan",
    "hong kong": "Hong Kong",
}

def parse_country(loc: str) -> str:
    if not loc:
        return "Unknown"
    
    loc_clean = loc.strip().lower()
    loc_upper = loc.strip().upper()
    
    if loc_upper in US_EXPLICIT:
        return "United States"
    if loc_upper in CANADA_EXPLICIT:
        return "Canada"
    if loc_upper in UK_EXPLICIT:
        return "United Kingdom"
    if loc_upper in UAE_EXPLICIT:
        return "United Arab Emirates"
    
    # Check for "united states", "usa", "us"
    if any(x in loc_clean for x in ["united states", "usa", " u.s.", " u.s.a."]):
        return "United States"
        
    parts = [p.strip().upper() for p in loc.split(",")]
    if len(parts) >= 2:
        last_part = parts[-1]
        if last_part in US_STATES:
            return "United States"
            
    for key, val in COUNTRIES.items():
        if f" {key}" in f" {loc_clean}" or loc_clean.startswith(key):
            return val
            
    if "remote" in loc_clean:
        return "Remote / Global"
        
    if len(parts) >= 2:
        cand = parts[-1].title()
        if len(cand) > 3:
            return cand
            
    return loc.title()

def analyze_file(path: str, stats: dict, samples: dict):
    if not os.path.exists(path):
        print(f"File not found: {path}")
        return
        
    with open(path, "r", encoding="utf-8") as f:
        jobs = json.load(f)
        
    print(f"Loaded {len(jobs)} jobs from {os.path.basename(path)}")
    
    # Inspect first item to understand schema
    if jobs:
        print("Schema sample keys:", list(jobs[0].keys()))
        
    for j in jobs:
        # Check standard location keys (locations or location)
        locs = j.get("locations") or j.get("location")
        if not locs:
            locs = ["Unknown"]
        elif isinstance(locs, str):
            locs = [locs]
            
        for loc in locs:
            country = parse_country(loc)
            stats[country] = stats.get(country, 0) + 1
            if country not in samples:
                samples[country] = set()
            if len(samples[country]) < 5:
                samples[country].add(loc)

def main():
    stats = {}
    samples = {}
    
    print("Starting Country Analysis on local Simplify datasets...")
    analyze_file(SUMMER_INTERNS_PATH, stats, samples)
    analyze_file(NEW_GRAD_PATH, stats, samples)
    
    sorted_stats = sorted(stats.items(), key=lambda x: x[1], reverse=True)
    
    print("\n" + "="*50)
    print(f"COUNTRY BREAKDOWN ({len(sorted_stats)} countries found)")
    print("="*50)
    print(f"{'Country':<30} | {'Job Count':<10}")
    print("-" * 45)
    for country, count in sorted_stats:
        print(f"{country:<30} | {count:<10}")
        
    print("\nLocation Samples:")
    print("="*50)
    for country, count in sorted_stats[:10]:
        print(f"- {country}: {', '.join(list(samples[country]))}")

    # Write breakdown to a markdown artifact
    artifact_path = r"C:\Users\Navat\.gemini\antigravity-ide\brain\e4518169-c11d-4f65-ba48-4827e6d5ec00\country_job_stats.md"
    with open(artifact_path, "w", encoding="utf-8") as f:
        f.write("# Job Breakdown by Country\n\n")
        f.write(f"This breakdown is generated from scanning the local raw job datasets (`Summer2026-Internships` and `New-Grad-Positions` lists).\n\n")
        f.write(f"### Total Unique Countries: {len(sorted_stats)}\n\n")
        f.write("| Country | Number of Job Postings |\n")
        f.write("| :--- | :--- |\n")
        for country, count in sorted_stats:
            f.write(f"| {country} | {count} |\n")
        f.write("\n### Location Heuristic Samples\n")
        for country, count in sorted_stats[:15]:
            f.write(f"- **{country}**: {', '.join(list(samples[country]))}\n")
            
    print(f"\nWritten stats to: {artifact_path}")

if __name__ == "__main__":
    main()
