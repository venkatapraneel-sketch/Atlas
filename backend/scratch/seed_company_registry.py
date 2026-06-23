import os
import sys
import time
import asyncio
import uuid
from typing import List, Dict, Any
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import insert_supabase, query_supabase, delete_supabase

# 1. Massively Expanded Greenhouse Companies (250+ top tech target companies/startups)
GREENHOUSE_COMPANIES = [
    # Top Tier & Existing
    "spacex", "databricks", "stripe", "mongodb", "datadog", "waymo", "anthropic",
    "okta", "oscar", "brex", "roblox", "airbnb", "adyen", "elastic", "cloudflare",
    "figma", "twilio", "instacart", "reddit", "affirm", "gitlab",
    "robinhood", "intercom", "lyft", "rubrik", "jfrog", "coinbase",
    "gusto", "vercel", "chime", "discord", "duolingo", "dropbox",
    "hubspot", "zendesk", "splunk", "crowdstrike", "fortinet", "palo-alto-networks",
    "zscaler", "snowflake", "amplitude", "mixpanel", "segment", "braze", "klaviyo",
    "rippling", "checkr", "scale-ai", "hugging-face", "cohere", "together-ai", "perplexity",
    "plaid", "carta", "ramp", "mercury", "sofi", "supabase", "fly-io", "railway", "deno",
    "pulumi", "snyk", "stability-ai", "eleven-labs", "shopify", "spotify", "soundcloud",
    "substack", "medium", "asana", "notion", "linear", "clickup", "monday", "zapier",
    "airtable", "coda", "dbt-labs", "fivetran", "airbyte", "rudderstack", "metabase",
    "postman", "freshworks", "meesho", "browserstack",
    # Additional Premium Product & SaaS Companies
    "atlassian", "hashicorp", "sentry", "loom", "vanta", "docusign", "pandadoc",
    "slack", "zoom", "miro", "pitch", "descript", "launchdarkly", "newrelic",
    "dynatrace", "logrocket", "hotjar", "optimizely", "convertkit", "mailchimp",
    "sendgrid", "activecampaign", "gainsight", "totango", "churnzero", "drift",
    "front", "helpscout", "wrike", "smartsheet", "basecamp", "meetup", "vimeo",
    "coursera", "udemy", "pluralsight", "udacity", "chegg", "quizlet", "khan-academy",
    "nerdwallet", "remitly", "mastercard", "visa", "toast", "lightspeed", "revolut",
    "klarna", "wise", "nubank", "n26", "wealthfront", "betterment", "acorns",
    "stash", "lendup", "kabbage", "funding-circle", "lending-club", "prosper",
    "upstart", "afterpay", "sezzle", "splitit", "gocardless", "checkout", "rapyd",
    "dlocal", "ebanx", "payoneer", "flywire", "bill-com", "divvy", "airbase",
    "mesh-payments", "teampay", "dashlane", "1password", "bitwarden", "keeper",
    "lastpass", "ping-identity", "duo-security", "onelogin", "auth0", "clerk",
    "stytch", "workos", "frontegg", "descope", "kinde", "keycloak", "fusionauth",
    "ory", "supertokens", "nhost", "appwrite", "pocketbase", "convex", "hasura",
    "prisma", "drizzle", "planetscale", "neon", "cockroach-labs", "yugabyte",
    "scylladb", "clickhouse", "singlestore", "starburst", "dremio", "trino",
    "presto", "duckdb", "motherduck", "timescale", "influxdata", "questdb",
    "couchbase", "datastax", "neo4j", "memgraph", "tigergraph", "arangodb",
    "redis", "valkey", "dragonfly", "keydb", "aerospike", "hazelcast",
    "memcached", "couchdb", "pouchdb", "rxdb", "watermelondb", "realm",
    "sqlite", "libsql", "wingify", "capillary-technologies", "observe-ai",
    "uniphore", "persistent-systems", "highradius", "whatfix", "acko",
    "inmobi", "chargebee", "outreach", "salesloft", "gong", "chorus-ai",
    # Enterprise & Cloud Tech
    "paloaltonetworks", "huggingface", "together", "flyio", "dbt", "algolia",
    "altair", "anaplan", "appian", "athenahealth", "autodesk", "avalara",
    "avepoint", "backbase", "bentley-systems", "blackline", "blue-prism",
    "box", "brightcove", "c3-ai", "cadence-design-systems", "calix", "cargurus",
    "carvana", "ceridian", "cimpress", "cint", "cisco", "citrix", "cloudera",
    "clover-network", "commvault", "confluent", "cornerstone-ondemand", "coupa",
    "coveo", "cyberark", "cybereason", "darktrace", "data-robot", "delphix",
    "digitalocean", "domo", "everbridge", "exl-service", "f5-networks",
    "fair-isaac", "fastly", "five9", "fleetcor", "flexport", "formstack",
    "forter", "foursquare", "genesys", "genpact", "globant", "godaddy",
    "guidewire", "hackerone", "infor", "informatica", "infosys", "interactive-brokers",
    "intuit", "iron-mountain", "itron", "ivanti", "jamf", "juniper-networks",
    "kaltura", "kaseya", "knowbe4", "kustomer", "lexisnexis", "liveperson",
    "liveramp", "logmein", "looker", "luminate", "lyra-health", "mambu",
    "marketo", "mathworks", "mcafee", "mediatek", "medallia", "micro-strategy",
    "mimecast", "mindbody", "mural", "ncino", "n-able", "netapp", "netdocuments",
    "netsuite", "new-relic", "nutanix", "nxp-semiconductors", "one-trust",
    "open-text", "outsystems", "pagerduty", "paylocity", "pega-systems",
    "pivotal", "plex", "progress-software", "proofpoint", "ptc", "pure-storage",
    "q2-ebanking", "qlik", "qualtrics", "quantum-metric", "rapid7", "rhapsody",
    "ringcentral", "sailpoint", "samsara", "sas", "seismic", "semrush",
    "sensor-tower", "shutterstock", "sitecore", "skedulo", "sovos",
    "sprout-social", "sps-commerce", "sumo-logic", "synopsys", "sysdig",
    "tableau", "talend", "tanium", "teads", "teamviewer", "tempus",
    "tenable", "teradata", "thoughtworks", "tibco", "tripadvisor", "uipath",
    "unity", "varonis", "veeva", "veracode", "verint", "veritas", "viasat",
    "virtusa", "vmware", "vonage", "vox-media", "walkme", "workato",
    "workiva", "xero", "yandex", "yext", "yoox", "zillow", "zoominfo", "zuora"
]

# 2. Massively Expanded Lever Companies (120+ top target companies)
LEVER_COMPANIES = [
    # Existing
    "floqast", "netflix", "canva", "quora", "ziprecruiter", "doordash", "palantir",
    "epic-games", "calm", "headspace", "strava", "warby-parker", "hims-hers", "oura",
    "whoop", "wealthfront", "webflow", "bubble", "retool", "dataiku", "collibra",
    "cred", "dream-sports", "sharechat", "coindcx", "upstox", "cashfree", "fi-money",
    # Additional Tech & Indian Innovators
    "clevertap", "moengage", "urban-company", "ninjacart", "sarvam-ai", "mad-street-den",
    "yellow-ai", "haptik", "hotstar", "inmobi", "lenskart", "ola-cabs", "paytm",
    "swiggy", "zomato", "byjus", "unacademy", "vedantu", "upgrad", "eruditus",
    "bharatpe", "onecard", "slice", "mobikwik", "jupiter", "epifi", "wazirx",
    "zebpay", "mudrex", "polygon", "solana", "ethereum", "ripple", "stellar",
    "cardano", "polkadot", "chainlink", "uniswap", "aave", "maker", "compound",
    "synthetix", "dydx", "lido", "rocketpool", "frax", "curve", "balancer",
    "yearn", "sushiswap", "pancakeswap", "quickswap", "spookyswap", "traderjoe",
    "velodrome", "aerodrome", "camelot", "orca", "raydium", "meteora",
    "jupiter-exchange", "drift-protocol", "marginfi", "kamino", "parcl",
    "tensor", "backpack", "phantom", "glow", "slope", "solflare", "trustwallet",
    "metamask", "rabby", "rainbow", "coinbase-wallet", "ledger", "trezor",
    "brave", "opera", "vivaldi", "duckduckgo", "tor", "mullvad", "proton",
    "tutanota", "skiff", "standard-notes", "amplitude", "mixpanel", "heap",
    "pendo", "front", "helpscout", "wrike", "smartsheet", "basecamp", "meetup",
    "userpilot", "chameleon", "appcues", "speakit", "userlane", "helppier",
    "inline", "stonly", "document360", "gitbook", "read-me", "readme",
    "zoom", "bluejeans", "lifesize", "starleaf", "pax8", "appdirect",
    "cloudblue", "sherweb", "ingrammicro", "techdata", "synnex", "arrow-electronics"
]

# 3. Massively Expanded Ashby Companies (80+ top target startups & tech elite)
ASHBY_COMPANIES = [
    # Existing
    "cursor", "baseten", "modal", "anyscale", "prefect", "runway", "turso", "xata",
    "tinybird", "qdrant", "weaviate", "pinecone", "milvus", "encore", "temporal",
    "resend", "loops", "mistral", "replicate", "fal", "cerebras", "pika", "cal", "dub",
    # Additional AI, Developer Tooling and Web3 Startups
    "notion", "linear", "render", "warp", "superhuman", "arc", "browser-company",
    "vercel", "railway", "fly", "supabase", "convex", "neon", "planetscale",
    "clerk", "stytch", "workos", "posthog", "june", "segment", "rudderstack",
    "airbyte", "fivetran", "dagster", "astronomer", "airflow", "kubernetes",
    "docker", "buoyant", "solo-io", "tetrate", "kong", "tyk", "gravitee",
    "traefik", "nginx", "imperva", "radware", "barracuda", "sophos",
    "checkpoint", "trellix", "symantec", "trendmicro", "sentinelone",
    "carbonblack", "qualys", "checkmarx", "appsecco", "we45", "nullcon",
    "harness", "circleci", "travisci", "semaphoreci", "buddyci", "codefresh",
    "argoproj", "fluxcd", "rancher", "k3s", "k3d", "kind", "minikube"
]

# 4. SmartRecruiters Companies (30+ premium financial, tech, and enterprise firms)
SMARTRECRUITERS_COMPANIES = [
    "MorganStanley", "Societe-Generale", "BNY-Mellon", "NatWest-Group",
    "Nomura", "Standard-Chartered", "Credit-Suisse",
    "Twitter", "Airtel", "Ericsson", "Nokia", "Philips",
    "Siemens-Healthineers", "ABB", "Schneider-Electric",
    "Mahindra", "L-and-T-Technology-Services", "Mphasis",
    "Hexaware-Technologies",
    "Booking-Holdings", "Just-Eat-Takeaway", "trivago",
    "Zalando", "OLX", "Prosus",
    "Fresenius", "Danaher", "Becton-BD",
    "Saint-Gobain", "Michelin", "ArcelorMittal"
]

# 5. Global Capability Centers (GCCs) in India using Workday / SuccessFactors (25+ top targets)
INDIA_GCCS = [
    # Retail & Consumer
    {"name": "Walmart Global Tech India", "ats_platform": "workday", "ats_slug": "walmart", "subdomain": "walmart.wd5", "board": "Walmart_External_Careers", "cities": ["Bengaluru", "Chennai"], "tier": 2, "layer": 2},
    {"name": "Target India", "ats_platform": "workday", "ats_slug": "target", "subdomain": "target.wd1", "board": "target_careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    {"name": "Lowe's India", "ats_platform": "workday", "ats_slug": "lowes", "subdomain": "lowes.wd5", "board": "Lowes_External_Careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    {"name": "Tesco Bengaluru", "ats_platform": "workday", "ats_slug": "tesco", "subdomain": "tesco.wd1", "board": "tesco_careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    # Financial Services
    {"name": "JPMorgan Chase India", "ats_platform": "workday", "ats_slug": "jpmorgan", "subdomain": "jpmorgan.wd5", "board": "JPMC_Careers", "cities": ["Bengaluru", "Mumbai", "Hyderabad"], "tier": 2, "layer": 2},
    {"name": "Goldman Sachs India", "ats_platform": "workday", "ats_slug": "goldmansachs", "subdomain": "goldmansachs.wd5", "board": "Goldman_Sachs_Careers", "cities": ["Bengaluru", "Hyderabad"], "tier": 2, "layer": 2},
    {"name": "BlackRock India", "ats_platform": "workday", "ats_slug": "blackrock", "subdomain": "blackrock.wd1", "board": "BlackRock_Professional_Careers", "cities": ["Mumbai", "Bengaluru", "Gurgaon"], "tier": 2, "layer": 2},
    {"name": "Citi India", "ats_platform": "workday", "ats_slug": "citi", "subdomain": "citi.wd5", "board": "Citi_Careers", "cities": ["Mumbai", "Pune", "Chennai"], "tier": 2, "layer": 2},
    {"name": "UBS India", "ats_platform": "successfactors", "ats_slug": "ubs", "cities": ["Pune", "Hyderabad"], "tier": 2, "layer": 2},
    {"name": "Deutsche Bank India", "ats_platform": "successfactors", "ats_slug": "deutschebank", "cities": ["Pune", "Mumbai"], "tier": 2, "layer": 2},
    {"name": "Fidelity India", "ats_platform": "workday", "ats_slug": "fidelity", "subdomain": "fidelity.wd5", "board": "Fidelity_Careers", "cities": ["Chennai", "Bengaluru"], "tier": 2, "layer": 2},
    {"name": "American Express India", "ats_platform": "workday", "ats_slug": "amex", "subdomain": "amex.wd5", "board": "Amex_Careers", "cities": ["Gurgaon"], "tier": 2, "layer": 2},
    # Aerospace, Industrial & Healthcare
    {"name": "Honeywell India", "ats_platform": "successfactors", "ats_slug": "honeywell", "cities": ["Bengaluru", "Hyderabad", "Chennai"], "tier": 2, "layer": 2},
    {"name": "GE Aerospace India", "ats_platform": "workday", "ats_slug": "ge", "subdomain": "ge.wd5", "board": "GE_External_Careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    {"name": "GE Healthcare India", "ats_platform": "workday", "ats_slug": "gehealthcare", "subdomain": "gehealthcare.wd5", "board": "GE_Healthcare_Careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    {"name": "Boeing India", "ats_platform": "workday", "ats_slug": "boeing", "subdomain": "boeing.wd1", "board": "Boeing_Careers", "cities": ["Bengaluru"], "tier": 2, "layer": 2},
    {"name": "Bosch India", "ats_platform": "successfactors", "ats_slug": "bosch", "cities": ["Bengaluru", "Chennai", "Pune"], "tier": 2, "layer": 2},
    {"name": "Siemens India", "ats_platform": "successfactors", "ats_slug": "siemens", "cities": ["Mumbai", "Bengaluru"], "tier": 2, "layer": 2},
    {"name": "ABB India", "ats_platform": "successfactors", "ats_slug": "abb", "cities": ["Bengaluru", "Chennai"], "tier": 2, "layer": 2},
    {"name": "Philips India", "ats_platform": "workday", "ats_slug": "philips", "subdomain": "philips.wd3", "board": "Philips_Careers", "cities": ["Pune", "Bengaluru"], "tier": 2, "layer": 2},
    {"name": "UnitedHealth Group India", "ats_platform": "workday", "ats_slug": "uhg", "subdomain": "uhg.wd5", "board": "UHG_Careers", "cities": ["Hyderabad", "Bengaluru"], "tier": 2, "layer": 2}
]

# 6. India IT Services (15+ major systems integrators / service providers)
INDIA_IT_SERVICES = [
    {"name": "Infosys", "ats_platform": "successfactors", "ats_slug": "infosys", "tier": 6, "layer": 6},
    {"name": "Wipro", "ats_platform": "successfactors", "ats_slug": "wipro", "tier": 6, "layer": 6},
    {"name": "HCLTech", "ats_platform": "successfactors", "ats_slug": "hcltech", "tier": 6, "layer": 6},
    {"name": "Tech Mahindra", "ats_platform": "successfactors", "ats_slug": "techmahindra", "tier": 6, "layer": 6},
    {"name": "LTIMindtree", "ats_platform": "successfactors", "ats_slug": "ltimindtree", "tier": 6, "layer": 6},
    {"name": "Mphasis", "ats_platform": "successfactors", "ats_slug": "mphasis", "tier": 6, "layer": 6},
    {"name": "Persistent Systems", "ats_platform": "greenhouse", "ats_slug": "persistent-systems", "tier": 6, "layer": 6},
    {"name": "Coforge", "ats_platform": "successfactors", "ats_slug": "coforge", "tier": 6, "layer": 6},
    {"name": "Hexaware Technologies", "ats_platform": "successfactors", "ats_slug": "hexaware", "tier": 6, "layer": 6},
    {"name": "Capgemini India", "ats_platform": "successfactors", "ats_slug": "capgemini", "tier": 6, "layer": 6},
    {"name": "Accenture India", "ats_platform": "successfactors", "ats_slug": "accenture", "tier": 6, "layer": 6},
    {"name": "Cognizant India", "ats_platform": "successfactors", "ats_slug": "cognizant", "tier": 6, "layer": 6},
    {"name": "DXC Technology India", "ats_platform": "successfactors", "ats_slug": "dxc", "tier": 6, "layer": 6}
]

# 7. Indian Unicorns using Darwinbox (15+ major targets)
INDIA_UNICORNS_DARWINBOX = [
    {"name": "Razorpay", "ats_slug": "razorpay"},
    {"name": "Groww", "ats_slug": "groww"},
    {"name": "Meesho", "ats_slug": "meesho"},
    {"name": "PhonePe", "ats_slug": "phonepe"},
    {"name": "Paytm Money", "ats_slug": "paytmmoney"},
    {"name": "Nykaa", "ats_slug": "nykaa"},
    {"name": "Zetwerk", "ats_slug": "zetwerk"},
    {"name": "Shiprocket", "ats_slug": "shiprocket"},
    {"name": "Udaan", "ats_slug": "udaan"},
    {"name": "BharatPe", "ats_slug": "bharatpe"},
    {"name": "Dehaat", "ats_slug": "dehaat"},
    {"name": "Spinny", "ats_slug": "spinny"},
    {"name": "CarDekho", "ats_slug": "cardekho"},
    {"name": "Mobikwik", "ats_slug": "mobikwik"},
    {"name": "BlackBuck", "ats_slug": "blackbuck"}
]

# 8. Free Public Job APIs (Virtual registry entries mapping to aggregator routes)
PUBLIC_APIS = [
    {"name": "Remotive Jobs", "ats_slug": "remotive"},
    {"name": "Arbeitnow Jobs", "ats_slug": "arbeitnow"},
    {"name": "WeWorkRemotely", "ats_slug": "weworkremotely"},
    {"name": "Jobicy", "ats_slug": "jobicy"},
    {"name": "MyCareersFuture SG", "ats_slug": "mycareersfuture"},
]

async def seed_registry():
    print("Checking if Supabase company_registry exists and seeding it...")
    
    # Check if company_registry is accessible
    try:
        companies = await query_supabase("company_registry", {"limit": "1"})
        print(f"Connection verified. Found {len(companies)} current registry entries.")
    except Exception as e:
        print(f"Error connecting to company_registry: {e}")
        print("Please verify that you have run the database migration DDL schema first!")
        return

    records = []

    # Seeding Greenhouse Companies
    for slug in GREENHOUSE_COMPANIES:
        name = slug.replace("-", " ").title()
        records.append({
            "id": f"comp_gh_{slug.replace('-', '_')}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug,
            "website": f"https://www.{slug}.com",
            "careers_page": f"https://boards.greenhouse.io/{slug}",
            "country": "USA",
            "company_type": "product",
            "tier": 4,
            "layer": 1,
            "estimated_size": "201-1000",
            "ats_platform": "greenhouse",
            "ats_slug": slug,
            "connector_type": "greenhouse_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 6,
            "crawl_priority": 5,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "existing_ats_poller",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding Lever Companies
    for slug in LEVER_COMPANIES:
        name = slug.replace("-", " ").title()
        records.append({
            "id": f"comp_lv_{slug.replace('-', '_')}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug,
            "website": f"https://www.{slug}.com",
            "careers_page": f"https://jobs.lever.co/{slug}",
            "country": "USA",
            "company_type": "product",
            "tier": 4,
            "layer": 1,
            "estimated_size": "201-1000",
            "ats_platform": "lever",
            "ats_slug": slug,
            "connector_type": "lever_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 6,
            "crawl_priority": 5,
            "supports_incremental": True,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "existing_ats_poller",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding Ashby Companies
    for slug in ASHBY_COMPANIES:
        name = slug.replace("-", " ").title()
        records.append({
            "id": f"comp_as_{slug.replace('-', '_')}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug,
            "website": f"https://www.{slug}.com",
            "careers_page": f"https://jobs.ashbyhq.com/{slug}",
            "country": "USA",
            "company_type": "startup",
            "tier": 3,
            "layer": 1,
            "estimated_size": "51-200",
            "ats_platform": "ashby",
            "ats_slug": slug,
            "connector_type": "ashby_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 6,
            "crawl_priority": 5,
            "supports_incremental": True,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "existing_ats_poller",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding SmartRecruiters Companies
    for slug in SMARTRECRUITERS_COMPANIES:
        name = slug.replace("-", " ").title()
        records.append({
            "id": f"comp_sr_{slug.replace('-', '_')}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug.lower(),
            "website": f"https://www.{slug.lower()}.com",
            "careers_page": f"https://careers.smartrecruiters.com/{slug}",
            "country": "USA",
            "company_type": "enterprise",
            "tier": 4,
            "layer": 1,
            "estimated_size": "1001-5000",
            "ats_platform": "smartrecruiters",
            "ats_slug": slug,
            "connector_type": "smartrecruiters_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 6,
            "crawl_priority": 5,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "smartrecruiters_list",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding India GCCs
    for gcc in INDIA_GCCS:
        slug = gcc["ats_slug"]
        records.append({
            "id": f"comp_gcc_{slug}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": gcc["name"],
            "display_name": gcc["name"],
            "aliases": [gcc["name"]],
            "slug": f"{slug}-india",
            "website": f"https://www.{slug}.com",
            "careers_page": f"https://{gcc.get('subdomain', '')}.myworkdayjobs.com/{slug}" if gcc["ats_platform"] == "workday" else f"https://careers.{slug}.com",
            "country": "India",
            "city": gcc["cities"][0],
            "hiring_countries": ["India"],
            "company_type": "gcc",
            "tier": gcc["tier"],
            "layer": gcc["layer"],
            "estimated_size": gcc.get("estimated_size", "5000+"),
            "ats_platform": gcc["ats_platform"],
            "ats_slug": slug,
            "connector_type": f"{gcc['ats_platform']}_scraper" if gcc["ats_platform"] == "workday" else f"{gcc['ats_platform']}_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 12,
            "crawl_priority": 3,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "india_gcc_list",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding India IT Services
    for its in INDIA_IT_SERVICES:
        slug = its["ats_slug"]
        records.append({
            "id": f"comp_it_{slug}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": its["name"],
            "display_name": its["name"],
            "aliases": [its["name"]],
            "slug": slug,
            "website": f"https://www.{slug}.com",
            "careers_page": its.get("portal_url", f"https://careers.{slug}.com"),
            "country": "India",
            "city": "Bengaluru",
            "hiring_countries": ["India"],
            "company_type": "service",
            "tier": its["tier"],
            "layer": its["layer"],
            "estimated_size": "5000+",
            "ats_platform": its["ats_platform"],
            "ats_slug": slug,
            "connector_type": f"{its['ats_platform']}_scraper",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 12,
            "crawl_priority": 3,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "india_it_services_list",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding Darwinbox India Unicorns
    for unicorn in INDIA_UNICORNS_DARWINBOX:
        slug = unicorn["ats_slug"]
        name = unicorn["name"]
        records.append({
            "id": f"comp_uni_{slug}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug,
            "website": f"https://www.{slug}.co" if slug == "groww" else f"https://www.{slug}.com",
            "careers_page": f"https://careers.darwinbox.com/ms/{slug}",
            "country": "India",
            "city": "Bengaluru",
            "hiring_countries": ["India"],
            "company_type": "startup",
            "tier": 3,
            "layer": 3,
            "estimated_size": "1001-5000",
            "ats_platform": "darwinbox",
            "ats_slug": slug,
            "connector_type": "darwinbox_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 6,
            "crawl_priority": 3,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "india_unicorn_list",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Seeding Free Public APIs
    for api in PUBLIC_APIS:
        slug = api["ats_slug"]
        name = api["name"]
        records.append({
            "id": f"comp_pub_{slug}"[:30] + f"_{uuid.uuid4().hex[:6]}",
            "canonical_name": name,
            "display_name": name,
            "aliases": [name],
            "slug": slug,
            "website": f"https://www.{slug}.com" if slug != "mycareersfuture" else "https://www.mycareersfuture.gov.sg",
            "careers_page": f"https://www.mycareersfuture.gov.sg" if slug == "mycareersfuture" else f"https://www.{slug}.com",
            "country": "Remote" if slug != "mycareersfuture" else "Singapore",
            "company_type": "aggregator",
            "tier": 5,
            "layer": 10,
            "estimated_size": "1-50",
            "ats_platform": "public_apis",
            "ats_slug": slug,
            "connector_type": "public_apis_api",
            "ats_confidence": 1.0,
            "crawl_frequency_hours": 4,
            "crawl_priority": 2,
            "supports_incremental": False,
            "next_crawl_at": int(time.time()),
            "crawl_status": "pending",
            "discovery_source": "public_apis_list",
            "is_active": True,
            "is_verified": True,
            "created_at": int(time.time()),
            "updated_at": int(time.time()),
            "creation_time": int(time.time() * 1000)
        })

    # Programmatically deduplicate companies by canonical_name and slug
    seen_canonical = set()
    seen_slugs = set()
    deduped_records = []
    for rec in records:
        cname = rec["canonical_name"]
        slug_val = rec.get("slug")
        if not slug_val:
            slug_val = rec["canonical_name"].lower().replace(" ", "-")
            rec["slug"] = slug_val
        
        cname_lower = cname.lower()
        slug_lower = slug_val.lower()

        if cname_lower not in seen_canonical and slug_lower not in seen_slugs:
            seen_canonical.add(cname_lower)
            seen_slugs.add(slug_lower)
            deduped_records.append(rec)
        else:
            print(f"Skipping duplicate company or slug in seed records: {cname} (slug: {slug_val})")
    records = deduped_records

    print("Clearing existing entries from registry to start clean...")
    await delete_supabase("company_registry", {"id": "not.is.null"})

    # PostgREST batch insertion requires every record in the array to have the exact same keys
    # Collect all unique keys present in any record
    all_keys = set()
    for rec in records:
        all_keys.update(rec.keys())
    
    # Fill in missing keys with None for all records
    for rec in records:
        for key in all_keys:
            if key not in rec:
                rec[key] = None

    print(f"Preparing to insert {len(records)} company records into Supabase registry...")
    
    # We do batch insertion of 100 records
    batch_size = 100
    for i in range(0, len(records), batch_size):
        batch = records[i:i+batch_size]
        res = await insert_supabase("company_registry", batch)
        print(f"  Inserted batch {i//batch_size + 1} ({len(batch)} records).")

    print("Seeding complete!")

if __name__ == "__main__":
    asyncio.run(seed_registry())
