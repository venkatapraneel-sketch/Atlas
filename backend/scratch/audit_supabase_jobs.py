import os
import sys
import asyncio
import re
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import query_supabase

# US state codes
US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI"
}

# Canadian province codes
CA_PROVINCES = {
    "ON", "BC", "QC", "AB", "MB", "SK", "NS", "NB", "NL", "PE", "NT", "YT", "NU"
}

# Overrides for city to country mapping
CITY_COUNTRY_OVERRIDES = {
    "london": "United Kingdom",
    "bengaluru": "India",
    "bangalore": "India",
    "hyderabad": "India",
    "chennai": "India",
    "mumbai": "India",
    "pune": "India",
    "new delhi": "India",
    "delhi": "India",
    "noida": "India",
    "gurgaon": "India",
    "gurugram": "India",
    "dubai": "United Arab Emirates",
    "abu dhabi": "United Arab Emirates",
    "berlin": "Germany",
    "munich": "Germany",
    "muenchen": "Germany",
    "münchen": "Germany",
    "frankfurt": "Germany",
    "hamburg": "Germany",
    "stuttgart": "Germany",
    "paris": "France",
    "dublin": "Ireland",
    "toronto": "Canada",
    "vancouver": "Canada",
    "montreal": "Canada",
    "montréal": "Canada",
    "ottawa": "Canada",
    "calgary": "Canada",
    "waterloo": "Canada",
    "kitchener": "Canada",
    "sydney": "Australia",
    "melbourne": "Australia",
    "brisbane": "Australia",
    "singapore": "Singapore",
    "tokyo": "Japan",
    "amsterdam": "Netherlands",
    "stockholm": "Sweden",
    "zurich": "Switzerland",
    "zürich": "Switzerland",
    "geneva": "Switzerland",
    "genève": "Switzerland",
    "basel": "Switzerland",
    "bern": "Switzerland",
    "barcelona": "Spain",
    "madrid": "Spain",
    "milan": "Italy",
    "rome": "Italy",
    "warsaw": "Poland",
    "copenhagen": "Denmark",
    "oslo": "Norway",
    "helsinki": "Finland",
    "brussels": "Belgium",
    "vienna": "Austria",
    "shanghai": "China",
    "beijing": "China",
    "hong kong": "Hong Kong",
    "taipei": "Taiwan",
    "seoul": "South Korea",
    "tel aviv": "Israel",
}

# Country keywords
COUNTRIES_KEYWORDS = {
    "united states": "United States",
    "usa": "United States",
    "u.s.a.": "United States",
    "america": "United States",
    "canada": "Canada",
    "united kingdom": "United Kingdom",
    "uk": "United Kingdom",
    "great britain": "United Kingdom",
    "england": "United Kingdom",
    "scotland": "United Kingdom",
    "wales": "United Kingdom",
    "ireland": "Ireland",
    "germany": "Germany",
    "deutschland": "Germany",
    "india": "India",
    "singapore": "Singapore",
    "france": "France",
    "netherlands": "Netherlands",
    "holland": "Netherlands",
    "sweden": "Sweden",
    "poland": "Poland",
    "switzerland": "Switzerland",
    "suisse": "Switzerland",
    "schweiz": "Switzerland",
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
    "uae": "United Arab Emirates",
    "united arab emirates": "United Arab Emirates",
    "portugal": "Portugal",
}

def classify_location(loc: str) -> str:
    if not loc:
        return "Unknown"
    
    loc_clean = loc.strip().lower()
    
    if loc_clean in ["remote", "global", "anywhere", "remote / global", "remote status"]:
        return "Remote / Global"
        
    for kw, country in COUNTRIES_KEYWORDS.items():
        if re.search(rf"\b{re.escape(kw)}\b", loc_clean):
            if kw == "mexico" and "new mexico" in loc_clean:
                return "United States"
            return country
            
    for city, country in CITY_COUNTRY_OVERRIDES.items():
        if re.search(rf"\b{re.escape(city)}\b", loc_clean):
            return country

    parts = [p.strip().upper() for p in loc.split(",")]
    if len(parts) >= 2:
        last_part = parts[-1]
        if last_part in US_STATES:
            return "United States"
        if last_part in CA_PROVINCES:
            return "Canada"
            
    if parts[-1] in ["USA", "US", "U.S.", "U.S.A."]:
        return "United States"
    if parts[-1] in ["CAN", "CANADA"]:
        return "Canada"
    if parts[-1] in ["UK", "U.K.", "GB", "G.B."]:
        return "United Kingdom"

    us_states_names = {
        "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware",
        "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
        "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota", "mississippi",
        "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico",
        "new york", "north carolina", "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania",
        "rhode island", "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont",
        "virginia", "washington", "west virginia", "wisconsin", "wyoming", "district of columbia"
    }
    for state in us_states_names:
        if re.search(rf"\b{re.escape(state)}\b", loc_clean):
            return "United States"

    if "remote" in loc_clean:
        return "Remote / Global"

    return loc.strip().title()

async def main():
    print("Fetching active jobs from Supabase...")
    all_jobs = []
    limit = 1000
    offset = 0
    while True:
        params = {
            "select": "id,location,source,active,country",
            "limit": str(limit),
            "offset": str(offset)
        }
        batch = await query_supabase("jobs", params)
        if not batch:
            break
        all_jobs.extend(batch)
        print(f"  Loaded batch of {len(batch)} jobs (Total: {len(all_jobs)})")
        if len(batch) < limit:
            break
        offset += limit
        
    if not all_jobs:
        print("No jobs found in database.")
        return
        
    print(f"Loaded {len(all_jobs)} jobs from database.")
    
    country_stats = {}
    active_stats = {}
    source_stats = {}
    
    for j in all_jobs:
        loc = j.get("location")
        source = j.get("source", "Unknown")
        active = j.get("active", True)
        
        # Determine country from database field or classify
        country = j.get("country")
        if not country:
            country = classify_location(loc)
            
        country_stats[country] = country_stats.get(country, 0) + 1
        if active:
            active_stats[country] = active_stats.get(country, 0) + 1
            
        source_stats[source] = source_stats.get(source, 0) + 1
        
    print("\n--- JOB STATS BY COUNTRY ---")
    sorted_countries = sorted(country_stats.items(), key=lambda x: x[1], reverse=True)
    for c, cnt in sorted_countries:
        act_cnt = active_stats.get(c, 0)
        print(f"  {c}: {cnt} total ({act_cnt} active)")
        
    print("\n--- JOB STATS BY SOURCE ---")
    sorted_sources = sorted(source_stats.items(), key=lambda x: x[1], reverse=True)
    for s, cnt in sorted_sources:
        print(f"  {s}: {cnt}")

if __name__ == "__main__":
    asyncio.run(main())
