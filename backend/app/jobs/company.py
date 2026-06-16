import re

def canonicalize_company_name(name: str) -> str:
    """
    Standardize corporate names to lowercase, stripping legal designations, 
    abbreviations, and symbols.
    
    Examples:
    Google LLC -> google
    Google Inc. -> google
    GOOGLE -> google
    """
    if not name:
        return ""
    
    # Convert to lowercase and strip whitespace
    c = name.lower().strip()
    
    # Strip common legal suffixes (using word boundary or end of string)
    suffixes = [
        r'\bllc\b', r'\binc\b', r'\bcorp\b', r'\bcorporation\b', r'\bco\b',
        r'\bltd\b', r'\blimited\b', r'\bgmbh\b', r'\bpvt\b', r'\bpty\b'
    ]
    
    for suffix in suffixes:
        c = re.sub(suffix, '', c)
        
    # Remove punctuation
    c = re.sub(r'[^\w\s]', '', c)
    
    # Collapse multiple spaces into one and strip
    c = re.sub(r'\s+', ' ', c).strip()
    
    return c

def make_company_slug(name: str) -> str:
    """
    Generate a pure alphanumeric slug for company matching.
    """
    canonical = canonicalize_company_name(name)
    return re.sub(r'[^a-z0-9]', '', canonical)
