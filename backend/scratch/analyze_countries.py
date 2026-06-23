import os
import httpx
import json

CONVEX_URL = "https://shocking-elk-500.convex.cloud"
CONVEX_DEPLOY_KEY = "dev:shocking-elk-500|eyJ2MiI6ImNkMDRlNWM3ZmMwZDQ4MDk4OTg3ZGZiNjAyZWI4ZjNiIn0="

US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI", "US", "USA"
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

async def main():
    url = f"{CONVEX_URL}/api/query"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {CONVEX_DEPLOY_KEY}"
    }
    payload = {
        "path": "jobs:listAll",
        "args": {},
        "format": "json"
    }
    async with httpx.AsyncClient() as client:
        response = await client.post(url, json=payload, headers=headers, timeout=60.0)
        jobs = response.json().get("value", [])
        
    print(f"Total jobs retrieved: {len(jobs)}")
    
    stats = {}
    location_samples = {}
    
    for j in jobs:
        loc = j.get("location", "")
        country = parse_country(loc)
        stats[country] = stats.get(country, 0) + 1
        if country not in location_samples:
            location_samples[country] = set()
        if len(location_samples[country]) < 5:
            location_samples[country].add(loc)
            
    # Sort stats descending
    sorted_stats = sorted(stats.items(), key=lambda x: x[1], reverse=True)
    
    print("\n--- Country Breakdown ---")
    print(f"{'Country':<25} | {'Count':<10}")
    print("-" * 40)
    for country, count in sorted_stats:
        print(f"{country:<25} | {count:<10}")
        
    print("\n--- Samples by Country ---")
    for country, count in sorted_stats[:10]:
        samples = list(location_samples[country])
        print(f"{country}: {', '.join(samples)}")

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
