-- DDL Schema Extensions for ATLAS Jobs - Supabase/PostgreSQL Phase A Migration
-- Run this in your Supabase Dashboard SQL Editor to prepare the database for global company discovery and multi-source ingestion.

-- 1. Create company_registry table (Replaces/extends passive companies table)
CREATE TABLE IF NOT EXISTS company_registry (
    id                  VARCHAR(255) PRIMARY KEY,
    
    -- Identity
    canonical_name      TEXT NOT NULL UNIQUE,
    display_name        TEXT NOT NULL,
    aliases             TEXT[],                    -- ["Google LLC", "Google Inc", "Alphabet"]
    slug                VARCHAR(255) UNIQUE,       -- "google" for URL usage
    
    -- Web Presence
    website             TEXT,
    careers_page        TEXT,                      -- direct careers URL
    logo_url            TEXT,
    
    -- Geography
    headquarters        TEXT,
    country             VARCHAR(100),              -- "India", "USA", "UK"
    city                TEXT,
    hiring_countries    TEXT[],                    -- ["India", "USA", "Singapore"]
    
    -- Classification
    company_type        VARCHAR(100),              -- "product", "service", "gcc", "startup", etc.
    industry            TEXT,
    sub_industry        TEXT,
    tier                INT,                       -- 1=BigTech, 2=GCC, 3=Unicorn, 4=Product, 5=SaaS, etc.
    layer               INT,                       -- maps to the 13 layers in the spec
    
    -- Company Size
    estimated_size      VARCHAR(100),              -- "1-50", "51-200", "201-1000", "1001-5000", "5000+"
    founded_year        INT,
    
    -- ATS Configuration  
    ats_platform        VARCHAR(100),              -- "greenhouse", "lever", "ashby", "workday", etc.
    ats_slug            VARCHAR(255),              -- company slug on the ATS platform
    ats_api_url         TEXT,                      -- direct API endpoint (if known)
    connector_type      VARCHAR(100),              -- "greenhouse_api", "lever_api", "workday_scraper"
    ats_confidence      FLOAT,                     -- 0.0 to 1.0 detection confidence
    ats_detected_at     BIGINT,
    
    -- Crawl Configuration
    crawl_frequency_hours INT DEFAULT 6,           -- how often to crawl (hours)
    crawl_priority      INT DEFAULT 5,             -- 1=highest, 10=lowest
    supports_incremental BOOLEAN DEFAULT FALSE,
    last_crawled_at     BIGINT,
    next_crawl_at       BIGINT,
    
    -- Crawl Health
    crawl_status        VARCHAR(50) DEFAULT 'pending',  -- "pending", "ok", "failing", "dead"
    consecutive_failures INT DEFAULT 0,
    last_error          TEXT,
    last_success_at     BIGINT,
    
    -- Counters
    active_jobs_count   INT DEFAULT 0,
    historical_jobs_count INT DEFAULT 0,
    
    -- Source Tracking
    discovery_source    TEXT,                      -- "manual", "ycombinator", "greenhouse_discovery", etc.
    
    -- Quality Score (Section 10)
    quality_score       FLOAT,
    quality_score_breakdown JSONB,
    
    -- Priority / Crawl state parameters (Section 6)
    funding_stage       VARCHAR(100),
    hiring_frequency    VARCHAR(50),
    peak_hiring_months  INT[],
    consecutive_zero_job_crawls INT DEFAULT 0,
    manual_override_priority VARCHAR(50),
    manual_override_expiry BIGINT,

    -- Status
    is_active           BOOLEAN DEFAULT TRUE,
    is_verified         BOOLEAN DEFAULT FALSE,
    
    -- Timestamps
    created_at          BIGINT NOT NULL,
    updated_at          BIGINT NOT NULL,
    creation_time       BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_registry_country ON company_registry(country);
CREATE INDEX IF NOT EXISTS idx_registry_ats ON company_registry(ats_platform);
CREATE INDEX IF NOT EXISTS idx_registry_tier ON company_registry(tier);
CREATE INDEX IF NOT EXISTS idx_registry_crawl ON company_registry(next_crawl_at, is_active);
CREATE INDEX IF NOT EXISTS idx_registry_layer ON company_registry(layer);
CREATE INDEX IF NOT EXISTS idx_registry_quality_score ON company_registry(quality_score);


-- 2. Alter jobs table to add content hashing and archiving columns
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_hash VARCHAR(32);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS last_hash_change BIGINT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS archived_at BIGINT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS archive_reason VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS country VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS registry_company_id VARCHAR(255);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description_language VARCHAR(50);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS was_translated BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_jobs_content_hash ON jobs(content_hash);
CREATE INDEX IF NOT EXISTS idx_jobs_is_archived ON jobs(is_archived);
CREATE INDEX IF NOT EXISTS idx_jobs_country ON jobs(country);
CREATE INDEX IF NOT EXISTS idx_jobs_language ON jobs(description_language);


-- 3. Create connector_health table
CREATE TABLE IF NOT EXISTS connector_health (
    id                  VARCHAR(255) PRIMARY KEY,
    connector_name      VARCHAR(100) NOT NULL,
    company_registry_id VARCHAR(255) REFERENCES company_registry(id) ON DELETE SET NULL,
    last_check          BIGINT,
    status              VARCHAR(50),               -- "healthy", "degraded", "dead"
    avg_response_ms     FLOAT,
    success_rate_7d     FLOAT,
    jobs_fetched_7d     INT,
    last_error          TEXT,
    creation_time       BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_connector_health_status ON connector_health(status);


-- 4. Alter job_ingestion_runs table to add run tracking columns
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS connector_name VARCHAR(100);
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS companies_crawled INT DEFAULT 0;
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS companies_failed INT DEFAULT 0;
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS countries_covered TEXT[];
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS incremental BOOLEAN DEFAULT TRUE;


-- 5. Create company_discovery_queue table
CREATE TABLE IF NOT EXISTS company_discovery_queue (
    id                  VARCHAR(255) PRIMARY KEY,
    company_name        TEXT NOT NULL,
    website             TEXT,
    discovery_source    TEXT,
    ats_detected        VARCHAR(100),
    priority            INT DEFAULT 5,
    status              VARCHAR(50) DEFAULT 'pending',  -- "pending", "processing", "done", "failed"
    created_at          BIGINT NOT NULL,
    processed_at        BIGINT
);

CREATE INDEX IF NOT EXISTS idx_discovery_queue_status ON company_discovery_queue(status);
CREATE INDEX IF NOT EXISTS idx_discovery_queue_priority ON company_discovery_queue(priority);
