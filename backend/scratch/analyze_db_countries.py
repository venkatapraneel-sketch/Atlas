import asyncio
import sys
import os
import re

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.jobs.router import call_convex

# 2-letter US state codes
US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI"
}

# 2-letter Canadian province codes
CA_PROVINCES = {
    "ON", "BC", "QC", "AB", "MB", "SK", "NS", "NB", "NL", "PE", "NT", "YT", "NU"
}

# Mapping of common cities/regions or explicitly incorrect mappings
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
    "barcelona": "Spain",
    "madrid": "Spain",
    "seville": "Spain",
    "sevilla": "Spain",
    "milan": "Italy",
    "milano": "Italy",
    "rome": "Italy",
    "roma": "Italy",
    "sao paulo": "Brazil",
    "são paulo": "Brazil",
    "rio de janeiro": "Brazil",
    "mexico city": "Mexico",
    "guadalajara": "Mexico",
    "monterrey": "Mexico",
    "warsaw": "Poland",
    "warszawa": "Poland",
    "krakow": "Poland",
    "kraków": "Poland",
    "copenhagen": "Denmark",
    "københavn": "Denmark",
    "oslo": "Norway",
    "helsinki": "Finland",
    "brussels": "Belgium",
    "bruxelles": "Belgium",
    "vienna": "Austria",
    "wien": "Austria",
    "shanghai": "China",
    "beijing": "China",
    "shenzhen": "China",
    "hong kong": "Hong Kong",
    "taipei": "Taiwan",
    "seoul": "South Korea",
    "tel aviv": "Israel",
}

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
    "españa": "Spain",
    "italy": "Italy",
    "italia": "Italy",
    "brazil": "Brazil",
    "brasil": "Brazil",
    "mexico": "Mexico",
    "méxico": "Mexico",
    "israel": "Israel",
    "denmark": "Denmark",
    "danmark": "Denmark",
    "norway": "Norway",
    "norge": "Norway",
    "finland": "Finland",
    "belgium": "Belgium",
    "belgique": "Belgium",
    "belgien": "Belgium",
    "austria": "Austria",
    "österreich": "Austria",
    "new zealand": "New Zealand",
    "south africa": "South Africa",
    "china": "China",
    "south korea": "South Korea",
    "korea": "South Korea",
    "taiwan": "Taiwan",
    "hong kong": "Hong Kong",
    "uae": "United Arab Emirates",
    "united arab emirates": "United Arab Emirates",
    "portugals": "Portugal",
    "portugal": "Portugal",
    "greece": "Greece",
    "czechia": "Czech Republic",
    "czech republic": "Czech Republic",
    "hungary": "Hungary",
    "romania": "Romania",
    "ukraine": "Ukraine",
    "russia": "Russia",
    "turkey": "Turkey",
    "philippines": "Philippines",
    "vietnam": "Vietnam",
    "thailand": "Thailand",
    "malaysia": "Malaysia",
    "indonesia": "Indonesia",
}

def clean_and_classify_location(loc: str) -> str:
    if not loc:
        return "Unknown"
    
    loc_clean = loc.strip().lower()
    
    # 1. Handle "remote" or "global" only strings
    if loc_clean in ["remote", "global", "anywhere", "remote / global", "remote status"]:
        return "Remote / Global"
        
    # 2. Check for explicit country names/keywords
    for kw, country in COUNTRIES_KEYWORDS.items():
        # Match as whole word or start/end
        if re.search(rf"\b{re.escape(kw)}\b", loc_clean):
            # Special case: "new mexico" is US, not Mexico
            if kw == "mexico" and "new mexico" in loc_clean:
                return "United States"
            return country
            
    # 3. Check for city overrides
    for city, country in CITY_COUNTRY_OVERRIDES.items():
        if re.search(rf"\b{re.escape(city)}\b", loc_clean):
            return country

    # 4. Check for state/province suffixes (e.g., "Chicago, IL" or "Toronto, ON")
    parts = [p.strip().upper() for p in loc.split(",")]
    if len(parts) >= 2:
        last_part = parts[-1]
        if last_part in US_STATES:
            return "United States"
        if last_part in CA_PROVINCES:
            return "Canada"
            
    # If it ends with USA/US or CAN
    if parts[-1] in ["USA", "US", "U.S.", "U.S.A."]:
        return "United States"
    if parts[-1] in ["CAN", "CANADA"]:
        return "Canada"
    if parts[-1] in ["UK", "U.K.", "GB", "G.B."]:
        return "United Kingdom"

    # 5. Check if it matches any US state spelled out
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

    # 6. Fallback checks for Remote
    if "remote" in loc_clean:
        # e.g., "Remote in CA" or "Remote, Texas" or "Remote, UK" -> already handled by states/keywords above
        # If no country detected but it says remote, return Remote / Global
        return "Remote / Global"

    # Default to first part capitalization or keep raw
    return loc.strip().title()

async def main():
    print("Fetching all jobs from Convex database...")
    try:
        all_jobs = await call_convex("query", "jobs:listAll", {})
        active_jobs = await call_convex("query", "jobs:listAllActive", {})
        print(f"Total jobs: {len(all_jobs)}")
        print(f"Active jobs: {len(active_jobs)}")
        
        # 1. Total jobs breakdown
        all_stats = {}
        all_samples = {}
        for j in all_jobs:
            loc = j.get("location")
            country = clean_and_classify_location(loc)
            all_stats[country] = all_stats.get(country, 0) + 1
            if country not in all_samples:
                all_samples[country] = set()
            if len(all_samples[country]) < 5:
                all_samples[country].add(loc)
                
        # 2. Active jobs breakdown
        active_stats = {}
        active_samples = {}
        for j in active_jobs:
            loc = j.get("location")
            country = clean_and_classify_location(loc)
            active_stats[country] = active_stats.get(country, 0) + 1
            if country not in active_samples:
                active_samples[country] = set()
            if len(active_samples[country]) < 5:
                active_samples[country].add(loc)
                
        # Sort
        sorted_all = sorted(all_stats.items(), key=lambda x: x[1], reverse=True)
        sorted_active = sorted(active_stats.items(), key=lambda x: x[1], reverse=True)
        
        # Generate report
        report_content = []
        report_content.append("# Job Breakdown by Country (Convex DB)")
        report_content.append(f"\nThis report breaks down the jobs stored in the Convex database by country of location.")
        report_content.append(f"\n## Summary")
        report_content.append(f"- **Total Unique Countries (All Jobs)**: {len(sorted_all)}")
        report_content.append(f"- **Total Unique Countries (Active Jobs)**: {len(sorted_active)}")
        report_content.append(f"- **Total Jobs in DB**: {len(all_jobs)}")
        report_content.append(f"- **Active Jobs in DB**: {len(active_jobs)}")
        
        report_content.append(f"\n## Active Jobs by Country")
        report_content.append("| Country | Active Job Count | Location Samples |")
        report_content.append("| :--- | :--- | :--- |")
        for country, count in sorted_active:
            samples_str = ", ".join(list(active_samples[country]))
            report_content.append(f"| {country} | {count} | {samples_str} |")
            
        report_content.append(f"\n## All Jobs by Country (Including Closed/Inactive)")
        report_content.append("| Country | Total Job Count | Location Samples |")
        report_content.append("| :--- | :--- | :--- |")
        for country, count in sorted_all:
            samples_str = ", ".join(list(all_samples[country]))
            report_content.append(f"| {country} | {count} | {samples_str} |")
            
        report_path = r"C:\Users\Navat\.gemini\antigravity-ide\brain\e4518169-c11d-4f65-ba48-4827e6d5ec00\country_job_stats.md"
        with open(report_path, "w", encoding="utf-8") as f:
            f.write("\n".join(report_content))
            
        print(f"Report written successfully to {report_path}")
        
        # Also print summary to stdout
        print("\nActive Jobs breakdown:")
        for country, count in sorted_active[:15]:
            print(f"  {country}: {count}")
            
    except Exception as e:
        print(f"Error executing analysis: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
