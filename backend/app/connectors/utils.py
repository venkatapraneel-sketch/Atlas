import re
from typing import Optional, tuple
from bs4 import BeautifulSoup

def clean_html(html: str) -> str:
    """
    Strips HTML tags from job description.
    Preserves structure as plain text.
    """
    if not html:
        return ""

    soup = BeautifulSoup(html, "html.parser")

    # Convert common block elements to newlines
    for tag in soup.find_all(
        ["p", "li", "h1", "h2", "h3", "h4", "br"]
    ):
        tag.insert_before("\n")
        tag.insert_after("\n")

    text = soup.get_text()

    # Clean up excessive whitespace
    lines = [
        line.strip()
        for line in text.splitlines()
    ]
    lines = [line for line in lines if line]
    return "\n".join(lines)

def parse_location_string(location_raw: str) -> tuple[Optional[str], Optional[str]]:
    """
    Extracts city and country from raw location string.
    Handles common formats:
    "San Francisco, CA" → ("San Francisco", "US")
    "London, United Kingdom" → ("London", "GB")
    "Remote" → (None, None)
    "Bengaluru, India" → ("Bengaluru", "IN")
    """
    if not location_raw:
        return None, None

    # Country name to ISO code mapping
    COUNTRY_MAP = {
        "united states": "US",
        "usa": "US",
        "u.s.": "US",
        "united kingdom": "GB",
        "uk": "GB",
        "england": "GB",
        "india": "IN",
        "canada": "CA",
        "australia": "AU",
        "germany": "DE",
        "singapore": "SG",
        "ireland": "IE",
        "netherlands": "NL",
        "france": "FR",
        "spain": "ES",
        "sweden": "SE",
        "denmark": "DK",
        "israel": "IL",
        "japan": "JP",
        "brazil": "BR",
        "mexico": "MX",
        "portugal": "PT",
        "south korea": "KR",
        "korea": "KR",
        "switzerland": "CH",
        "china": "CN",
        "poland": "PL",
        "ukraine": "UA",
        "taiwan": "TW",
        "uae": "AE",
        "united arab emirates": "AE",
    }

    # US state abbreviations
    US_STATES = {
        "AL", "AK", "AZ", "AR", "CA", "CO", "CT",
        "DE", "FL", "GA", "HI", "ID", "IL", "IN",
        "IA", "KS", "KY", "LA", "ME", "MD", "MA",
        "MI", "MN", "MS", "MO", "MT", "NE", "NV",
        "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
        "OK", "OR", "PA", "RI", "SC", "SD", "TN",
        "TX", "UT", "VT", "VA", "WA", "WV", "WI",
        "WY", "DC",
    }

    loc = location_raw.strip()
    loc_lower = loc.lower()

    # Check for explicit country name
    for country_name, iso_code in COUNTRY_MAP.items():
        if country_name in loc_lower:
            # Extract city if present
            parts = [p.strip() for p in loc.split(",")]
            city = parts[0] if len(parts) > 1 else None
            if city and city.lower() == "remote":
                city = None
            return city, iso_code

    # Check for US state abbreviation
    # Pattern: "City, ST" where ST is US state
    parts = [p.strip() for p in loc.split(",")]
    if len(parts) >= 2:
        potential_state = parts[-1].strip().upper()
        if potential_state in US_STATES:
            city = parts[0] if parts[0] else None
            return city, "US"

    # Unknown location
    return loc if loc else None, None
