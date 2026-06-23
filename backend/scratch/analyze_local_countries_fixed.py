import os
import json
import re

SUMMER_INTERNS_PATH = r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\Summer2026-Internships-dev\Summer2026-Internships-dev\.github\scripts\listings.json"
NEW_GRAD_PATH = r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\New-Grad-Positions-dev\New-Grad-Positions-dev\.github\scripts\listings.json"

# US state postal abbreviations + USA variations
US_POSTAL = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI", "US", "USA", "U.S.", "U.S.A."
}

# US states spelled out (lowercase for case-insensitive matching)
US_STATES_FULL = {
    "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware", "florida",
    "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine",
    "maryland", "massachusetts", "michigan", "minnesota", "mississippi", "missouri", "montana", "nebraska",
    "nevada", "new hampshire", "new jersey", "new mexico", "new york", "north carolina", "north dakota", "ohio",
    "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas",
    "utah", "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming", "district of columbia",
    "d.c.", "puerto rico", "virgin islands"
}

# Canadian province abbreviations + full names
CA_PROVINCES = {
    "ON", "BC", "QC", "AB", "MB", "SK", "NS", "NB", "NL", "PE", "NT", "YT", "NU",
    "ONTARIO", "BRITISH COLUMBIA", "QUEBEC", "QUÉBEC", "ALBERTA", "MANITOBA", "SASKATCHEWAN",
    "NOVA SCOTIA", "NEW BRUNSWICK", "NEWFOUNDLAND", "LABRADOR", "PRINCE EDWARD ISLAND"
}

# Explicit location keyword mappings
COUNTRIES_KEYWORDS = {
    "united kingdom": "United Kingdom",
    "uk": "United Kingdom",
    "england": "United Kingdom",
    "scotland": "United Kingdom",
    "wales": "United Kingdom",
    "great britain": "United Kingdom",
    "london": "United Kingdom",
    "ireland": "Ireland",
    "dublin": "Ireland",
    "germany": "Germany",
    "deutschland": "Germany",
    "berlin": "Germany",
    "munich": "Germany",
    "münchen": "Germany",
    "frankfurt": "Germany",
    "india": "India",
    "bengaluru": "India",
    "bangalore": "India",
    "hyderabad": "India",
    "chennai": "India",
    "pune": "India",
    "mumbai": "India",
    "noida": "India",
    "gurgaon": "India",
    "france": "France",
    "paris": "France",
    "spain": "Spain",
    "madrid": "Spain",
    "barcelona": "Spain",
    "mexico": "Mexico",
    "méxico": "Mexico",
    "singapore": "Singapore",
    "australia": "Australia",
    "sydney": "Australia",
    "melbourne": "Australia",
    "netherlands": "Netherlands",
    "amsterdam": "Netherlands",
    "switzerland": "Switzerland",
    "zurich": "Switzerland",
    "zürich": "Switzerland",
    "italy": "Italy",
    "milan": "Italy",
    "rome": "Italy",
    "brazil": "Brazil",
    "brasil": "Brazil",
    "poland": "Poland",
    "warsaw": "Poland",
    "sweden": "Sweden",
    "stockholm": "Sweden",
    "denmark": "Denmark",
    "copenhagen": "Denmark",
    "norway": "Norway",
    "oslo": "Norway",
    "finland": "Finland",
    "belgium": "Belgium",
    "brussels": "Belgium",
    "austria": "Austria",
    "vienna": "Austria",
    "japan": "Japan",
    "tokyo": "Japan",
    "china": "China",
    "hong kong": "Hong Kong",
    "taiwan": "Taiwan",
    "united arab emirates": "United Arab Emirates",
    "uae": "United Arab Emirates",
    "dubai": "United Arab Emirates",
    "israel": "Israel",
    "tel aviv": "Israel",
    "south africa": "South Africa",
    "portugal": "Portugal",
    "czech": "Czech Republic",
    "hungary": "Hungary",
    "romania": "Romania",
}

CITY_COUNTRY_OVERRIDES = {
    "nyc": "United States",
    "sf": "United States",
    "la": "United States",
    "san francisco": "United States",
    "fl": "United States",
    "ca": "United States",
    "ct": "United States",
    "pittsburgh pa": "United States",
    "dallas. tx": "United States",
    "plano tx": "United States",
    "buffalo ny": "United States",
    "seattle, w": "United States",
    "berkeley, m": "United States",
    "nashua, n": "United States",
    "northeastern united states": "United States",
    "gb": "United Kingdom",
    "can": "Canada",
    "usa": "United States",
    "us": "United States",
    "w": "United States", # part of "seattle, w"
    "m": "United States", # part of "berkeley, m"
    "n": "United States", # part of "nashua, n"
}

def parse_country(loc: str) -> str:
    if not loc:
        return "Unknown"
    
    loc_clean = loc.strip().lower()
    loc_upper = loc.strip().upper()
    
    # 1. Check for overrides first
    if loc_clean in CITY_COUNTRY_OVERRIDES:
        return CITY_COUNTRY_OVERRIDES[loc_clean]
        
    for kw, country in CITY_COUNTRY_OVERRIDES.items():
        if re.search(r'\b' + re.escape(kw) + r'\b', loc_clean):
            return country

    # 2. Check for explicit keywords
    for kw, country in COUNTRIES_KEYWORDS.items():
        if re.search(r'\b' + re.escape(kw) + r'\b', loc_clean):
            # Special case: "New Mexico" is in USA, not Mexico
            if kw == "mexico" and "new mexico" in loc_clean:
                return "United States"
            return country

    # 3. Check parts of comma-separated string
    parts = [p.strip() for p in loc.split(",")]
    if len(parts) >= 2:
        last_part = parts[-1]
        last_part_upper = last_part.upper()
        last_part_lower = last_part.lower()
        
        if last_part_upper in US_POSTAL or last_part_lower in US_STATES_FULL:
            return "United States"
        if last_part_upper in CA_PROVINCES:
            return "Canada"

    # 4. Check if the string contains a full US state name
    for state in US_STATES_FULL:
        if re.search(r'\b' + re.escape(state) + r'\b', loc_clean):
            return "United States"

    # 5. Check if it matches CA province names directly
    for prov in CA_PROVINCES:
        if re.search(r'\b' + re.escape(prov.lower()) + r'\b', loc_clean):
            return "Canada"

    # 6. Remote / Global / Europe / South America, etc.
    if "remote" in loc_clean or "global" in loc_clean or "anywhere" in loc_clean:
        return "Remote / Global"
    if "europe" in loc_clean:
        return "Europe"
    if "south america" in loc_clean:
        return "South America"
    if "africa" in loc_clean:
        return "Africa"

    # 7. Fallback
    if len(parts) >= 2:
        return parts[-1].strip().title()
        
    return loc.strip().title()

def analyze_file(path: str, stats: dict, samples: dict):
    if not os.path.exists(path):
        print(f"File not found: {path}")
        return
        
    with open(path, "r", encoding="utf-8") as f:
        jobs = json.load(f)
        
    print(f"Loaded {len(jobs)} jobs from {os.path.basename(path)}")
    
    for j in jobs:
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
    
    print("Starting country analysis on local datasets...")
    analyze_file(SUMMER_INTERNS_PATH, stats, samples)
    analyze_file(NEW_GRAD_PATH, stats, samples)
    
    sorted_stats = sorted(stats.items(), key=lambda x: x[1], reverse=True)
    
    print("\n" + "="*50)
    print(f"CORRECTED COUNTRY BREAKDOWN ({len(sorted_stats)} countries found)")
    print("="*50)
    for country, count in sorted_stats:
        print(f"{country:<30} | {count:<10}")
        
    # Write breakdown to a markdown artifact
    artifact_path = r"C:\Users\Navat\.gemini\antigravity-ide\brain\e4518169-c11d-4f65-ba48-4827e6d5ec00\country_job_stats.md"
    with open(artifact_path, "w", encoding="utf-8") as f:
        f.write("# Job Breakdown by Country (Local Datasets)\n\n")
        f.write(f"This breakdown is generated from scanning the local raw job datasets (`Summer2026-Internships` and `New-Grad-Positions` lists).\n\n")
        f.write(f"### Total Unique Countries: {len(sorted_stats)}\n\n")
        f.write("| Country | Number of Job Postings | Location Samples |\n")
        f.write("| :--- | :--- | :--- |\n")
        for country, count in sorted_stats:
            samples_str = ", ".join(list(samples[country]))
            f.write(f"| {country} | {count} | {samples_str} |\n")
            
    print(f"\nWritten corrected stats to: {artifact_path}")

if __name__ == "__main__":
    main()
