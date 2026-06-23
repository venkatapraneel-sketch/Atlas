-- DDL Schema for ATLAS Jobs - Supabase/PostgreSQL Migration
-- Generated to preserve exact Convex relationships by using VARCHAR IDs.

-- Enable UUID extension if needed, though we use original Convex string IDs for compatibility
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. users
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(255) PRIMARY KEY,
    clerk_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. companies
CREATE TABLE IF NOT EXISTS companies (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    website TEXT,
    logo_url TEXT,
    industry VARCHAR(255),
    description TEXT,
    ats_platform VARCHAR(100),
    ats_slug VARCHAR(255),
    created_at BIGINT NOT NULL,
    updated_at BIGINT,
    slug VARCHAR(255),
    tier INT,
    is_active BOOLEAN,
    ats_url TEXT,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_companies_name ON companies(name);
CREATE INDEX IF NOT EXISTS idx_companies_ats_platform_slug ON companies(ats_platform, ats_slug);

-- 3. canonical_groups
CREATE TABLE IF NOT EXISTS canonical_groups (
    id VARCHAR(255) PRIMARY KEY,
    group_id VARCHAR(255) UNIQUE NOT NULL,
    company VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    employment_type VARCHAR(100),
    remote_status VARCHAR(100),
    company_id VARCHAR(255) REFERENCES companies(id) ON DELETE SET NULL,
    representative_job_id VARCHAR(255), -- Will add foreign key constraint later to avoid circular dependency
    active BOOLEAN NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_canonical_groups_group_id ON canonical_groups(group_id);
CREATE INDEX IF NOT EXISTS idx_canonical_groups_active ON canonical_groups(active);

-- 4. jobs
CREATE TABLE IF NOT EXISTS jobs (
    id VARCHAR(255) PRIMARY KEY,
    external_id VARCHAR(255) UNIQUE NOT NULL,
    source VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    company VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    url TEXT NOT NULL,
    active BOOLEAN NOT NULL,
    description TEXT,
    embedding DOUBLE PRECISION[], -- vector array
    terms TEXT[] NOT NULL,
    ats_platform VARCHAR(100),
    ats_slug VARCHAR(255),
    ats_confidence DOUBLE PRECISION,
    date_posted BIGINT NOT NULL,
    remote_status VARCHAR(100),
    experience_level VARCHAR(100),
    employment_type VARCHAR(100),
    salary JSONB,
    created_at BIGINT,
    updated_at BIGINT,
    company_id VARCHAR(255) REFERENCES companies(id) ON DELETE SET NULL,
    canonical_group_id VARCHAR(255) REFERENCES canonical_groups(id) ON DELETE SET NULL,
    required_skills TEXT[],
    preferred_skills TEXT[],
    experience_years_required DOUBLE PRECISION,
    education_required TEXT,
    sponsors_visa BOOLEAN,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_external_id ON jobs(external_id);
CREATE INDEX IF NOT EXISTS idx_jobs_active ON jobs(active);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company);
CREATE INDEX IF NOT EXISTS idx_jobs_ats_platform ON jobs(ats_platform);
CREATE INDEX IF NOT EXISTS idx_jobs_date_posted ON jobs(date_posted);
CREATE INDEX IF NOT EXISTS idx_jobs_sponsors_visa ON jobs(sponsors_visa);
CREATE INDEX IF NOT EXISTS idx_jobs_canonical_group_id ON jobs(canonical_group_id);

-- Add representative_job_id foreign key constraint now that jobs table exists
ALTER TABLE canonical_groups ADD CONSTRAINT fk_representative_job_id FOREIGN KEY (representative_job_id) REFERENCES jobs(id) ON DELETE SET NULL;

-- 5. resumes
CREATE TABLE IF NOT EXISTS resumes (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    raw_text TEXT NOT NULL,
    file_storage_id VARCHAR(255) NOT NULL,
    is_tailored BOOLEAN NOT NULL DEFAULT FALSE,
    job_id VARCHAR(255) REFERENCES jobs(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL,
    file_format VARCHAR(10) NOT NULL,
    deleted_at BIGINT,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON resumes(user_id);
CREATE INDEX IF NOT EXISTS idx_resumes_status ON resumes(status);

-- 6. candidate_profiles
CREATE TABLE IF NOT EXISTS candidate_profiles (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id VARCHAR(255) NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    experience_years DOUBLE PRECISION NOT NULL,
    skills JSONB NOT NULL,
    education JSONB NOT NULL,
    projects JSONB NOT NULL,
    leadership JSONB,
    certifications JSONB,
    links JSONB,
    github_url TEXT,
    linkedin_url TEXT,
    portfolio_url TEXT,
    leetcode_url TEXT,
    other_links JSONB,
    status VARCHAR(50) NOT NULL,
    metadata JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_candidate_profiles_user_id ON candidate_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_candidate_profiles_resume_id ON candidate_profiles(resume_id);

-- 7. job_matches
CREATE TABLE IF NOT EXISTS job_matches (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    match_score DOUBLE PRECISION NOT NULL,
    matching_version VARCHAR(50) NOT NULL,
    fit_reasons TEXT[] NOT NULL,
    missing_skills TEXT[] NOT NULL,
    difficulty VARCHAR(50) NOT NULL,
    tailored_resume_id VARCHAR(255) REFERENCES resumes(id) ON DELETE SET NULL,
    created_at BIGINT NOT NULL,
    confidence DOUBLE PRECISION,
    fit_explanation TEXT,
    breakdown JSONB,
    skills_comparison JSONB,
    alignments JSONB,
    gap_analysis JSONB,
    career_alignment JSONB,
    algorithm_version VARCHAR(50),
    weights_version VARCHAR(50),
    profile_version VARCHAR(50),
    job_version VARCHAR(50),
    processing_time_ms INT,
    cache_status VARCHAR(50),
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_matches_user_id ON job_matches(user_id);
CREATE INDEX IF NOT EXISTS idx_job_matches_job_id ON job_matches(job_id);
CREATE INDEX IF NOT EXISTS idx_job_matches_user_id_score ON job_matches(user_id, match_score);

-- 8. saved_jobs
CREATE TABLE IF NOT EXISTS saved_jobs (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    deleted_at BIGINT,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_user_id ON saved_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_user_id_job_id ON saved_jobs(user_id, job_id);

-- 9. applications
CREATE TABLE IF NOT EXISTS applications (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL,
    cover_letter TEXT,
    deleted_at BIGINT,
    applied_at BIGINT NOT NULL,
    callback_status VARCHAR(50),
    callback_received_at BIGINT,
    reported_at BIGINT,
    match_score_at_apply DOUBLE PRECISION,
    resume_version_id VARCHAR(255) REFERENCES resumes(id) ON DELETE SET NULL,
    tailoring_changes_count INT,
    notification_sent_at BIGINT,
    interview_feedback TEXT,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_applications_user_id ON applications(user_id);
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_user_id_status ON applications(user_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_callback_status ON applications(callback_status);
CREATE INDEX IF NOT EXISTS idx_applications_notification_sent ON applications(notification_sent_at);

-- 10. processing_jobs
CREATE TABLE IF NOT EXISTS processing_jobs (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_type VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL,
    error TEXT,
    target_id VARCHAR(255),
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_user_id_status ON processing_jobs(user_id, status);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON processing_jobs(status);

-- 11. job_ingestion_runs
CREATE TABLE IF NOT EXISTS job_ingestion_runs (
    id VARCHAR(255) PRIMARY KEY,
    source VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    jobs_fetched INT NOT NULL,
    jobs_upserted INT NOT NULL,
    jobs_skipped INT NOT NULL,
    error TEXT,
    started_at BIGINT NOT NULL,
    completed_at BIGINT,
    duration INT,
    jobs_added INT,
    jobs_updated INT,
    jobs_archived INT,
    jobs_removed INT,
    duplicates INT,
    errors INT,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_ingestion_runs_status ON job_ingestion_runs(status);
CREATE INDEX IF NOT EXISTS idx_job_ingestion_runs_started_at ON job_ingestion_runs(started_at);

-- 12. candidate_intelligence
CREATE TABLE IF NOT EXISTS candidate_intelligence (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id VARCHAR(255) NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    career_summary TEXT NOT NULL,
    seniority_estimate VARCHAR(100) NOT NULL,
    career_domains TEXT[] NOT NULL,
    specialization_areas TEXT[] NOT NULL,
    experience_timeline JSONB NOT NULL,
    resume_quality JSONB NOT NULL,
    canonical_skills JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_candidate_intelligence_user_id ON candidate_intelligence(user_id);
CREATE INDEX IF NOT EXISTS idx_candidate_intelligence_resume_id ON candidate_intelligence(resume_id);

-- 13. job_intelligence
CREATE TABLE IF NOT EXISTS job_intelligence (
    id VARCHAR(255) PRIMARY KEY,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    required_skills JSONB NOT NULL,
    preferred_skills JSONB NOT NULL,
    education_requirements JSONB NOT NULL,
    experience_requirements JSONB NOT NULL,
    legal_requirements JSONB NOT NULL,
    remote_policy VARCHAR(255) NOT NULL,
    salary_range JSONB,
    responsibilities TEXT[] NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_intelligence_job_id ON job_intelligence(job_id);

-- 14. match_history
CREATE TABLE IF NOT EXISTS match_history (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    match_score DOUBLE PRECISION NOT NULL,
    algorithm_version VARCHAR(50) NOT NULL,
    weights_version VARCHAR(50) NOT NULL,
    profile_version VARCHAR(50) NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_match_history_user_id ON match_history(user_id);
CREATE INDEX IF NOT EXISTS idx_match_history_user_id_job_id ON match_history(user_id, job_id);

-- 15. match_weights
CREATE TABLE IF NOT EXISTS match_weights (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) UNIQUE NOT NULL,
    weights JSONB NOT NULL,
    version VARCHAR(50) NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_match_weights_user_id ON match_weights(user_id);

-- 16. career_profiles
CREATE TABLE IF NOT EXISTS career_profiles (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    overall_career_score DOUBLE PRECISION NOT NULL,
    ats_score DOUBLE PRECISION NOT NULL,
    resume_quality DOUBLE PRECISION NOT NULL,
    interview_readiness DOUBLE PRECISION NOT NULL,
    career_health DOUBLE PRECISION NOT NULL,
    profile_completeness DOUBLE PRECISION NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_career_profiles_user_id ON career_profiles(user_id);

-- 17. resume_versions
CREATE TABLE IF NOT EXISTS resume_versions (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id VARCHAR(255) NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    base_resume_id VARCHAR(255) NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    version_name VARCHAR(255) NOT NULL,
    created_from VARCHAR(100) NOT NULL,
    target_company VARCHAR(255),
    target_job VARCHAR(255),
    optimization_history JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    is_active BOOLEAN NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_resume_versions_user_id ON resume_versions(user_id);
CREATE INDEX IF NOT EXISTS idx_resume_versions_resume_id ON resume_versions(resume_id);

-- 18. cover_letters
CREATE TABLE IF NOT EXISTS cover_letters (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    company_id VARCHAR(255) REFERENCES companies(id) ON DELETE SET NULL,
    template TEXT NOT NULL,
    content TEXT NOT NULL,
    version INT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cover_letters_user_id ON cover_letters(user_id);
CREATE INDEX IF NOT EXISTS idx_cover_letters_job_id ON cover_letters(job_id);
CREATE INDEX IF NOT EXISTS idx_cover_letters_user_id_job_id ON cover_letters(user_id, job_id);

-- 19. interview_sessions
CREATE TABLE IF NOT EXISTS interview_sessions (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    company_id VARCHAR(255) REFERENCES companies(id) ON DELETE SET NULL,
    questions JSONB NOT NULL,
    answers JSONB,
    feedback JSONB,
    readiness_score DOUBLE PRECISION,
    weak_areas TEXT[],
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_user_id ON interview_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_job_id ON interview_sessions(job_id);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_user_id_job_id ON interview_sessions(user_id, job_id);

-- 20. career_recommendations
CREATE TABLE IF NOT EXISTS career_recommendations (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recommendation_type VARCHAR(100) NOT NULL,
    priority VARCHAR(50) NOT NULL,
    reason TEXT NOT NULL,
    confidence DOUBLE PRECISION NOT NULL,
    expected_impact TEXT NOT NULL,
    status VARCHAR(50) NOT NULL,
    created_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_career_recommendations_user_id ON career_recommendations(user_id);
CREATE INDEX IF NOT EXISTS idx_career_recommendations_status ON career_recommendations(status);
CREATE INDEX IF NOT EXISTS idx_career_recommendations_user_id_status ON career_recommendations(user_id, status);

-- 21. career_analytics
CREATE TABLE IF NOT EXISTS career_analytics (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    applications INT NOT NULL,
    responses INT NOT NULL,
    interviews INT NOT NULL,
    offers INT NOT NULL,
    acceptances INT NOT NULL,
    resume_versions INT NOT NULL,
    profile_growth DOUBLE PRECISION NOT NULL,
    skill_growth DOUBLE PRECISION NOT NULL,
    historical_metrics JSONB NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_career_analytics_user_id ON career_analytics(user_id);

-- 22. opportunity_radar
CREATE TABLE IF NOT EXISTS opportunity_radar (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    score_increase DOUBLE PRECISION NOT NULL,
    new_skills_unlocked TEXT[] NOT NULL,
    created_at BIGINT NOT NULL,
    seen BOOLEAN NOT NULL,
    dismissed BOOLEAN NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_opportunity_radar_user_id ON opportunity_radar(user_id);
CREATE INDEX IF NOT EXISTS idx_opportunity_radar_user_id_seen ON opportunity_radar(user_id, seen);

-- 23. company_intelligence
CREATE TABLE IF NOT EXISTS company_intelligence (
    id VARCHAR(255) PRIMARY KEY,
    company_id VARCHAR(255) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    canonical_name VARCHAR(255) NOT NULL,
    aliases TEXT[] NOT NULL,
    official_website TEXT,
    careers_website TEXT,
    logo TEXT,
    headquarters TEXT,
    office_locations TEXT[] NOT NULL,
    industry TEXT,
    sub_industry TEXT,
    company_size TEXT,
    founded_year INT,
    public_private_status VARCHAR(50) NOT NULL,
    stock_ticker VARCHAR(50),
    funding_stage TEXT,
    parent_company TEXT,
    description TEXT,
    products_services TEXT[] NOT NULL,
    business_domains TEXT[] NOT NULL,
    hiring_activity VARCHAR(50) NOT NULL,
    hiring_velocity DOUBLE PRECISION NOT NULL,
    hiring_trend VARCHAR(50) NOT NULL,
    active_openings INT NOT NULL,
    hiring_locations TEXT[] NOT NULL,
    internship_hiring BOOLEAN NOT NULL,
    new_grad_hiring BOOLEAN NOT NULL,
    experienced_hiring BOOLEAN NOT NULL,
    remote_hiring BOOLEAN NOT NULL,
    hybrid_hiring BOOLEAN NOT NULL,
    onsite_hiring BOOLEAN NOT NULL,
    historical_hiring_patterns JSONB,
    growth_rate DOUBLE PRECISION,
    growth_indicator TEXT,
    remote_percentage DOUBLE PRECISION,
    hybrid_percentage DOUBLE PRECISION,
    technology_stack JSONB NOT NULL,
    engineering_culture TEXT,
    roles_distribution JSONB NOT NULL,
    skills_requested JSONB NOT NULL,
    fastest_growing_skills TEXT[] NOT NULL,
    certifications_requested TEXT[] NOT NULL,
    education_requirements TEXT[] NOT NULL,
    experience_requirements TEXT[] NOT NULL,
    ats_provider TEXT,
    ats_platform TEXT,
    application_url_patterns TEXT[] NOT NULL,
    application_success_validation TEXT,
    job_freshness_days INT,
    resume_parsing_strictness VARCHAR(50),
    known_application_flow TEXT[],
    interview_stages TEXT[] NOT NULL,
    interview_format TEXT,
    common_technical_topics TEXT[] NOT NULL,
    behavioral_focus TEXT[] NOT NULL,
    coding_expectations TEXT,
    system_design_expectations TEXT,
    estimated_interview_difficulty VARCHAR(50) NOT NULL,
    typical_rounds INT,
    coding_rounds INT,
    behavioral_rounds INT,
    system_design_rounds INT,
    oa_provider TEXT,
    preparation_tips TEXT[],
    compensation JSONB,
    funding TEXT,
    ipo_status TEXT,
    valuation TEXT,
    revenue TEXT,
    layoffs TEXT,
    hiring_freeze BOOLEAN,
    acquisitions TEXT[],
    expansion_plans TEXT,
    job_quality JSONB,
    why_work_here TEXT[],
    timeline JSONB,
    analytics JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_company_intelligence_company_id ON company_intelligence(company_id);
CREATE INDEX IF NOT EXISTS idx_company_intelligence_canonical_name ON company_intelligence(canonical_name);

-- 24. job_descriptions
CREATE TABLE IF NOT EXISTS job_descriptions (
    id VARCHAR(255) PRIMARY KEY,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_descriptions_job_id ON job_descriptions(job_id);

-- 25. job_match_details
CREATE TABLE IF NOT EXISTS job_match_details (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id VARCHAR(255) NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    match_id VARCHAR(255) NOT NULL REFERENCES job_matches(id) ON DELETE CASCADE,
    breakdown JSONB,
    skills_comparison JSONB,
    alignments JSONB,
    gap_analysis JSONB,
    career_alignment JSONB,
    fit_explanation TEXT,
    creation_time BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_job_match_details_match_id ON job_match_details(match_id);
CREATE INDEX IF NOT EXISTS idx_job_match_details_user_id_job_id ON job_match_details(user_id, job_id);
