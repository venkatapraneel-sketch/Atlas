# Phase 4 Specification: Candidate Intelligence & Matching Engine

This document defines the definitive technical and architectural implementation specification for **Phase 4: Candidate Intelligence & Matching Engine** of ATLAS. It serves as the approved blueprint for transforming structured candidate profiles and job intelligence into deterministic, explainable, production-ready matches.

---

## SECTION 1 — PRODUCT DEFINITION

### Purpose of Phase 4
Phase 4 is the core intelligence layer of ATLAS. Its objective is to consume a candidate's structured profile (extracted in Phase 2) and target job listings (ingested in Phase 3) and generate high-fidelity, explainable compatibility ratings without vector search, graph databases, or monolithic heuristics. 

By separating match scoring from raw document text, this phase provides the foundation for explainable fits, gap analysis, career alignments, and candidate dashboard metrics.

```
┌─────────────────────────────────┐
│    Verified Candidate Profile   │ ──► [Candidate Intelligence Layer]
└─────────────────────────────────┘                   │
                                                      ▼
┌─────────────────────────────────┐           [Matching Engine] ──► [Match Intelligence Object]
│        Structured Job           │ ──► [Job Intelligence Layer]
└─────────────────────────────────┘
```

### Success Criteria
Phase 4 is considered successful if and only if:
1. **Model Reuse:** The matching engine consumes normalized `CandidateIntelligence` and `JobIntelligence` models instead of raw resume text or description strings.
2. **Modular Integrity:** Scoring is calculated by 14 isolated engines (Skill, Experience, Project, Education, etc.) rather than a single black-box function.
3. **Determinism and Reproducibility:** Matching runs with identical profiles, jobs, algorithms, and weights yield identical outputs.
4. **Explainable Scoring:** The match score (0–100) is accompanied by a breakdown detailing positive points, missing skills penalties, and transferable skill adjustments.
5. **Low Latency execution:** Calculations score, rank, and update a batch of 1,000 active jobs against a candidate's vector and attributes in under 2 seconds.

### In-Scope (Matching & Analysis)
* Compiling a reusable `CandidateIntelligence` model (canonical skills, timeline gap audits, seniority estimation, resume quality analysis).
* Compiling a reusable `JobIntelligence` model (required/preferred skills, work auth check, sponsorship, remote classification).
* Designing a taxonomy of 13 canonical skill categories and synonym mappings.
* Calculating a composite Match Score (0–100) and Match Confidence (0–100).
* Generating a detailed Match Intelligence Object (strengths, transferable skills, critical missing skills, alignment breakdowns).
* Creating deterministic transferability maps (SQL databases, frontend tools, deep learning frameworks clusters).
* Calculating Career Alignment estimations across 10 software engineering tracks.
* Exposing FastAPI endpoints for matching runs, updates, and results retrieval.
* Implementing reactive Next.js matches list visual components matching the premium GSAP styling of ATLAS.

### Out-of-Scope (Locked for V2+)
* Direct vector database searches (e.g. Pinecone, LanceDB).
* Knowledge Graph integrations (e.g. KuzuDB, Neo4j) or GraphRAG pipelines.
* Resume tailoring revisions, document generation, or cover letter compilations.
* Live application automation scripts (Playwright/Selenium Easy Apply bots).
* Scanning email mailboxes (Gmail OAuth synchronization).
* Mock interview question sheets or audio simulators.
* Learning roadmaps, course recommendations, or training programs.

---

## SECTION 2 — CANDIDATE INTELLIGENCE LAYER

The candidate intelligence model is compiled upon successful resume validation, translating the raw profile into standardized structural categories.

### Pydantic Model (`CandidateIntelligence`)
This model is stored in `/backend/app/schemas/profile.py` (or a dedicated `intelligence.py` file) and is consumed directly by the scoring algorithms:

```python
from pydantic import BaseModel, Field
from typing import List, Optional, Dict

class CanonicalSkill(BaseModel):
    name: str = Field(..., description="Normalized skill name (e.g., 'JavaScript')")
    category: str = Field(..., description="Canonical category (e.g., 'Programming Languages')")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    extractionSource: str = Field(..., description="Path in raw profile (e.g., 'projects[0].description')")
    surroundingTextSpan: str = Field(..., description="Exact context snippet containing the keyword")
    extractionMethod: str = Field(default="regex_taxonomy", description="Method: 'regex_taxonomy' | 'llm_ner'")

class TimelineInterval(BaseModel):
    company: str
    role: str
    durationMonths: int
    isRecent: bool = Field(..., description="True if within the last 18 months")

class TimelineGap(BaseModel):
    afterCompany: str
    gapMonths: int

class ExperienceTimeline(BaseModel):
    totalMonths: int
    intervals: List[TimelineInterval]
    gaps: List[TimelineGap]

class ResumeQualityMetrics(BaseModel):
    score: int = Field(..., ge=0, le=100)
    completeness: float = Field(..., ge=0.0, le=1.0, description="Presence of key sections")
    experienceQuality: float = Field(..., ge=0.0, le=1.0, description="Use of action verbs and impact metrics")
    projectQuality: float = Field(..., ge=0.0, le=1.0)
    leadershipQuality: float = Field(..., ge=0.0, le=1.0)
    educationQuality: float = Field(..., ge=0.0, le=1.0)
    certificationCoverage: float = Field(..., ge=0.0, le=1.0)
    skillsCoverage: float = Field(..., ge=0.0, le=1.0)
    improvementFeedback: List[str] = Field(default_factory=list)

class CandidateIntelligence(BaseModel):
    userId: str
    resumeId: str
    careerSummary: str
    seniorityEstimate: str = Field(..., description="intern | junior | mid | senior | lead")
    careerDomains: List[str] = Field(default_factory=list, description="frontend | backend | fullstack | ml | devops | data | mobile | security")
    specializationAreas: List[str] = Field(default_factory=list, description="e.g. ['distributed systems', 'ui/ux']")
    experienceTimeline: ExperienceTimeline
    resumeQuality: ResumeQualityMetrics
    canonicalSkills: List[CanonicalSkill] = Field(default_factory=list)
    createdAt: float
```

---

## SECTION 3 — JOB INTELLIGENCE LAYER

The job intelligence model parses and normalizes unstructured job descriptions into structured filters and requirements.

### Pydantic Model (`JobIntelligence`)
This model is stored in `/backend/app/schemas/profile.py` (or a dedicated `jobs.py` file):

```python
from pydantic import BaseModel, Field
from typing import List, Optional, Dict

class JobSkill(BaseModel):
    name: str
    category: str
    isCritical: bool = Field(default=False, description="True if marked as mandatory / must-have in text")
    surroundingTextSpan: str

class EducationRequirements(BaseModel):
    degreeRequired: str = Field(default="none", description="none | bachelors | masters | phd")
    fieldOfStudy: List[str] = Field(default_factory=list, description="e.g., ['Computer Science', 'Mathematics']")
    details: str

class ExperienceRequirements(BaseModel):
    minYears: float = Field(default=0.0)
    seniorityRequired: str = Field(default="entry", description="intern | entry | mid | senior | lead")
    details: str

class LegalRequirements(BaseModel):
    workAuthorizationRequired: str = Field(default="unspecified", description="us_citizen | green_card | unspecified")
    sponsorshipAvailable: bool = Field(default=False)

class SalaryBounds(BaseModel):
    min: Optional[float] = None
    max: Optional[float] = None
    currency: str = "USD"
    interval: str = "yearly" # hourly | monthly | yearly

class JobIntelligence(BaseModel):
    jobId: str
    requiredSkills: List[JobSkill] = Field(default_factory=list)
    preferredSkills: List[JobSkill] = Field(default_factory=list)
    educationRequirements: EducationRequirements
    experienceRequirements: ExperienceRequirements
    legalRequirements: LegalRequirements
    remotePolicy: str = Field(default="onsite", description="remote | hybrid | onsite")
    salaryRange: Optional[SalaryBounds] = None
    responsibilities: List[str] = Field(default_factory=list)
    createdAt: float
```

---

## SECTION 4 — SKILL TAXONOMY & NORMALIZATION

ATLAS enforces a strict canonical taxonomy mapping every extracted skill keyword into a defined category, accompanied by robust synonym normalization to prevent fragmented fits.

### Canonical Taxonomy Categories
* `Programming Languages`
* `Frontend`
* `Backend`
* `Cloud`
* `DevOps`
* `Databases`
* `AI / Machine Learning`
* `Data Engineering`
* `Cybersecurity`
* `Mobile`
* `Testing`
* `Version Control`
* `Developer Tools`

### Synonym Normalization Map
Normalizations are executed by a dictionary lookup resolver in `taxonomy.py` before calculations:

| Input Synonym | Canonical Normalization | Target Taxonomy Category |
| :--- | :--- | :--- |
| `JS`, `Javascript.js` | `JavaScript` | `Programming Languages` |
| `TS`, `Typescript.ts` | `TypeScript` | `Programming Languages` |
| `Py`, `Python3` | `Python` | `Programming Languages` |
| `Node`, `NodeJS` | `Node.js` | `Backend` |
| `ML`, `Deep Learning` | `Machine Learning` | `AI / Machine Learning` |
| `AI` | `Artificial Intelligence` | `AI / Machine Learning` |
| `LLM`, `LLMs`, `GenAI` | `Large Language Models` | `AI / Machine Learning` |
| `AWS`, `Amazon Web Services` | `Amazon Web Services` | `Cloud` |
| `GCP`, `Google Cloud` | `Google Cloud Platform` | `Cloud` |
| `Postgres`, `PostgreSQL` | `PostgreSql` | `Databases` |
| `Mongo`, `MongoDB` | `MongoDb` | `Databases` |
| `K8s` | `Kubernetes` | `DevOps` |
| `Docker` | `Docker` | `DevOps` |
| `Git`, `Github` | `Git` | `Version Control` |

### Skill Extraction Metadata Structure
Every skill mapped in Candidate or Job Intelligence must include provenance:

```json
{
  "name": "TypeScript",
  "category": "Programming Languages",
  "confidence": 0.98,
  "extractionSource": "resume.projects[0].description",
  "surroundingTextSpan": "Developed frontends using TypeScript, React, and GSAP.",
  "extractionMethod": "regex_taxonomy"
}
```

---

## SECTION 5 — MODULAR MATCHING ARCHITECTURE

To prevent monolithic failure modes and black-box scoring, ATLAS divides matching calculations across 14 isolated scoring engines coordinate by `/backend/app/matching/service.py`.

```
Candidate Intelligence   ──┐
Job Intelligence         ──┼──► [Matching Coordinator]
Configurable Weights     ──┘          │
                                      ├─► SkillEngine (30%)
                                      ├─► ExperienceEngine (20%)
                                      ├─► ProjectEngine (10%)
                                      ├─► EducationEngine (5%)
                                      ├─► DomainEngine (10%)
                                      ├─► TitleSimilarityEngine (10%)
                                      ├─► location/employment/cert/leadership/etc. (15%)
                                      │
                                      ▼
                               [Ranking Engine]
                                      │
                                      ▼
                            0-100 Score + Explanation Payload
```

### The 14 Scoring Engines

#### 1. Skill Engine
* **Purpose:** Evaluates intersection between candidate's canonical skills and job required/preferred skills.
* **Calculation:** 
  $$S_{skill} = \frac{\sum_{j \in Required} \max(Present(j), Transferable(j))}{|Required|} \times 100$$
  where $Present(j) = 1.0$, $Transferable(j) = \text{transferability\_coefficient}$ (e.g. 0.8), otherwise $0.0$.
* **Edge Cases:** If no skills are required, $S_{skill} = 100$. If candidate has zero skills, $S_{skill} = 0$.
* **Default Weight:** 30.0 (Configurable)

#### 2. Experience Engine
* **Purpose:** Assesses years of experience and seniority compatibility.
* **Calculation:** 
  $$S_{exp} = \min\left(100, \max\left(0, \frac{Y_{cand}}{Y_{req}}\right) \times 100\right)$$
* **Edge Cases:** If $Y_{req} = 0$, $S_{exp} = 100$. If candidate seniority estimation is lower than job required seniority (e.g., candidate is `junior` and job requires `lead`), apply a penalty of -20 to the Experience score.
* **Default Weight:** 20.0 (Configurable)

#### 3. Project Engine
* **Purpose:** Grades candidate's personal project relevance.
* **Calculation:** Computes Jaccard overlap of technologies listed under projects against required job skills:
  $$S_{proj} = \frac{|Skills_{req} \cap Tech_{projects}|}{|Skills_{req}|} \times 100$$
* **Edge Cases:** If no projects exist, $S_{proj} = 0$.
* **Default Weight:** 10.0 (Configurable)

#### 4. Education Engine
* **Purpose:** Validates degree levels and majors.
* **Calculation:** Map degrees to numeric levels (BS=1, MS=2, PhD=3). 
  - If $Level_{cand} \ge Level_{req}$, score is 100.
  - If $Level_{cand} < Level_{req}$: BS for MS = 50, BS for PhD = 25, MS for PhD = 75.
  - Field of Study: Exact match (Computer Science) multiplier = 1.0, related (Math/EE) = 0.75, unrelated = 0.25.
  $$S_{edu} = LevelScore \times FieldMultiplier$$
* **Edge Cases:** If job has no degree requirements, $S_{edu} = 100$.
* **Default Weight:** 5.0 (Configurable)

#### 5. Leadership Engine
* **Purpose:** Checks for organizational or coordination experience.
* **Calculation:** Binary check. $S_{lead} = 100$ if candidate has at least one leadership interval, else $0.0$.
* **Default Weight:** 5.0 (Configurable)

#### 6. Certification Engine
* **Purpose:** Validates required certs.
* **Calculation:** Ratio of job required certs present in candidate certifications.
* **Edge Cases:** If job has no required certs, $S_{cert} = 100$.
* **Default Weight:** 5.0 (Configurable)

#### 7. Technology Engine
* **Purpose:** Focuses on framework and database tool alignment.
* **Calculation:** Computes overlap of non-language technical skills (category: `Frontend`, `Backend`, `Databases`, `DevOps`) between candidate and job descriptions.
* **Default Weight:** 5.0 (Configurable)

#### 8. Domain Engine
* **Purpose:** Measures alignment of career specialization.
* **Calculation:** Percentage match between `candidate.careerDomains` and `job.domain` tags.
* **Default Weight:** 10.0 (Configurable)

#### 9. Title Similarity Engine
* **Purpose:** Evaluates keyword similarity in job titles.
* **Calculation:** Jaccard token overlap between candidate's past titles (and target title) and the target job title:
  $$S_{title} = \frac{|Words_{jobTitle} \cap Words_{pastTitles}|}{|Words_{jobTitle} \cup Words_{pastTitles}|} \times 100$$
* **Default Weight:** 10.0 (Configurable)

#### 10. Location Engine
* **Purpose:** Matches location and remote work policy.
* **Calculation:** 
  - If job is `remote`: 100.
  - If job is `hybrid` or `onsite`: If city/state matches candidate location, 100. If within same state (but different city), 70. Else, 0 (unless relocation is flagged, then 40).
* **Default Weight:** 5.0 (Configurable)

#### 11. Employment Engine
* **Purpose:** Evaluates type of hiring agreement.
* **Calculation:** Binary match between job employment type and candidate preference list. If match, 100, else 0.
* **Default Weight:** 5.0 (Configurable)

#### 12. Gap Analysis Engine
* **Purpose:** Identifies exact missing items and gathers strengths without producing learning pathways.
* **Behavior:** Identifies required skills missing from candidate intelligence profile. Compares education/experience thresholds to generate gaps.
* **Weight:** 0.0 (Non-scoring analysis engine)

#### 13. Explanation Engine
* **Purpose:** Formulates user-friendly descriptions and reproduces score additions/subtractions.
* **Behavior:** Compiles score contributions from each engine to output a reproducible scorecard.
* **Weight:** 0.0 (Non-scoring analysis engine)

#### 14. Ranking Engine
* **Purpose:** Integrates scoring weights, applies dealbreaker filters, and outputs the overall score and matching category tier.
* **Weight:** Coordinator Engine.

### Overall Match Score Formulation
The final compatibility score is calculated using the weighted sum of scores from engines 1 through 11, minus critical missing penalties:

$$Score_{overall} = \min\left(100, \max\left(0, \frac{\sum_{i=1}^{11} (w_i \times S_i)}{\sum w_i} - \sum P_{dealbreaker}\right)\right)$$

Where:
* $w_i$ is the configurable weight for scoring engine $i$.
* $S_i$ is the normalized score ($0 \le S_i \le 100$) from scoring engine $i$.
* $P_{dealbreaker}$ is a flat penalty of **-15 points** subtracted for each critical missing requirement (e.g., missing mandatory work authorization, missing critical required skills, or missing required degree level).

### Match Tiers
Matches are mapped to categories based on the final overall score:

* **Dream Match:** 95–100
* **Excellent Match:** 85–94
* **Strong Match:** 75–84
* **Good Match:** 65–74
* **Growth Opportunity:** 55–64 (technical core is solid, some required skills missing)
* **Stretch Role:** 45–54 (candidate falls slightly below experience/seniority criteria)
* **Weak Match:** <45

### Match Confidence Formulation
The confidence rating is computed independently from the score, rating the quality of data underlying the match run:

$$Confidence_{match} = 0.3 \times C_{resume\_comp} + 0.2 \times C_{job\_comp} + 0.2 \times C_{extraction} + 0.2 \times C_{url} + 0.1 \times C_{data\_quality}$$

Where:
* $C_{resume\_comp}$ = candidate profile fields filled (0.0 to 1.0).
* $C_{job\_comp}$ = job details fields populated (0.0 to 1.0).
* $C_{extraction}$ = metadata extraction confidence from resume parser (0.0 to 1.0).
* $C_{url}$ = `atsConfidence` score parsed from URL in job record (0.0 to 1.0).
* $C_{data\_quality}$ = source reliability score of the job board feed (0.0 to 1.0).

---

## SECTION 6 — THE MATCH INTELLIGENCE OBJECT

Every match evaluation compiles a standardized object stored in Convex, ensuring reproducibility and detail retrieval.

### Match Intelligence Schema (JSON Payload Interface)
```json
{
  "score": 84.5,
  "confidence": 0.92,
  "difficulty": "medium",
  "explanation": "Strong compatibility driven by 3+ years of React experience and Python project background. Some missing cloud skills (AWS) and location mismatch (hybrid role in Seattle; candidate resides in Portland).",
  "breakdown": {
    "Skills": 28,
    "Experience": 20,
    "Projects": 10,
    "Education": 5,
    "Domain": 10,
    "Title": 8,
    "Location": 3.5,
    "Leadership": 5,
    "Dealbreakers": -5
  },
  "skillsComparison": {
    "matched": ["React", "TypeScript", "Python", "PostgreSql", "Git"],
    "missing": ["Docker"],
    "transferable": [
      {
        "requiredSkill": "MySql",
        "candidateSkill": "PostgreSql",
        "category": "Databases",
        "transferabilityScore": 0.85
      }
    ],
    "criticalMissing": ["AWS"]
  },
  "alignments": {
    "education": {
      "matched": true,
      "details": "Candidate BS in Computer Science matches requirements."
    },
    "experience": {
      "matched": true,
      "requiredYears": 2.0,
      "actualYears": 3.5,
      "details": "Candidate has 3.5 years of SWE experience, exceeding the required 2.0 years."
    },
    "projects": {
      "relevanceScore": 0.85,
      "details": "E-Commerce Pipeline project shows relevant FastAPI & Redis skills."
    },
    "location": {
      "compatible": false,
      "candidateLocation": "Portland, OR",
      "jobLocation": "Seattle, WA (Hybrid)",
      "details": "Location mismatch. Job requires Hybrid attendance in Seattle; candidate Portland."
    }
  },
  "metadata": {
    "algorithmVersion": "v1.0-modular",
    "weightsVersion": "w1.0-default",
    "profileVersion": "1781500000_profile",
    "jobVersion": "1781510000_job",
    "generatedAt": 1781525000,
    "processingTimeMs": 115,
    "cacheStatus": "miss"
  }
}
```

### Transferable Skills Mapping Rules
Skills are classified dynamically based on sub-category clusters:

```
               Skill Category: Databases
        ┌──────────────────┬──────────────────┐
        ▼                  ▼                  ▼
    PostgreSQL           MySQL             MariaDB
        │                  │                  │
        └──────────────────┴──────────────────┘
            SQL Database Transferable Cluster
```

* **SQL Cluster:** `[PostgreSql, MySql, Sqlite, MariaDB, SqlServer, Oracle]` -> Transferability coefficient = 0.85. If job requires MySQL, and candidate has PostgreSQL, skill is marked as `transferable` (contributing 0.85 points of a match).
* **Frontend Cluster:** `[React, Vue, Angular, Svelte]` -> Transferability coefficient = 0.80.
* **Deep Learning Cluster:** `[PyTorch, TensorFlow, Keras, Jax]` -> Transferability coefficient = 0.90.
* **Cloud Infrastructure Cluster:** `[AWS, GCP, Azure]` -> Transferability coefficient = 0.75.

---

## SECTION 7 — GAP ANALYSIS & CAREER ALIGNMENT

The analysis engine evaluates candidate deficiencies and tracks pathway alignments without proposing learning materials.

### Gap Analysis Details
* **Top Missing Skills:** Extracted from required job skills not present or transferable in candidate intelligence, sorted by occurrence frequency in the job requirements.
* **Top Strengths:** Areas where candidate attributes exceed job requirements (e.g. candidate has 4 years of experience, job requires 1).
* **Weaknesses:** Sub-threshold alignments (e.g., degree field mismatch, location distance).
* **Missing Certifications:** Required certifications not present.
* **Experience Gaps:** Months/years below requirements.
* **Education Gaps:** Missing degree level.

### Career Alignment Estimations
Computes compatibility scores against 10 specific software developer paths using skill taxonomy mappings:

```
[Candidate Intelligence Profile]
               │
               ├─► Frontend Skills (TypeScript, React, CSS) ──► Frontend Engineering: 94%
               ├─► Backend Skills (Python, FastAPI, SQL)    ──► Backend Engineering: 82%
               └─► AI/ML Skills (PyTorch, TensorFlow)        ──► AI / ML Pathway:     15%
```

1. `Backend Engineering`
2. `Frontend Engineering`
3. `Full Stack`
4. `AI / ML`
5. `Data Engineering`
6. `DevOps`
7. `Mobile`
8. `Cloud`
9. `Cybersecurity`
10. `Research`

* **Logic Formulation:** Calculate the sum of candidate's verified skills matching a target domain taxonomy category, divided by the domain's core keyword set, combined with job title keywords checks:
  $$Score_{path} = 0.7 \times \frac{|Skills_{cand} \cap Taxonomy_{path}|}{|Taxonomy_{path}|} + 0.3 \times TitleKeywordsCheck$$

---

## SECTION 8 — CONVEX DATABASE ARCHITECTURE

Upgrades to `convex/schema.ts` to accommodate Candidate/Job Intelligence models and the Match structures.

### Schema Upgrades (`convex/schema.ts`)
```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Existing users, resumes, saved_jobs, applications, processing_jobs tables are preserved...

  // TABLE: candidate_intelligence (NEW)
  candidate_intelligence: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    careerSummary: v.string(),
    seniorityEstimate: v.string(), // "intern" | "junior" | "mid" | "senior" | "lead"
    careerDomains: v.array(v.string()),
    specializationAreas: v.array(v.string()),
    experienceTimeline: v.object({
      totalMonths: v.number(),
      intervals: v.array(
        v.object({
          company: v.string(),
          role: v.string(),
          durationMonths: v.number(),
          isRecent: v.boolean(),
        })
      ),
      gaps: v.array(v.object({ afterCompany: v.string(), gapMonths: v.number() })),
    }),
    resumeQuality: v.object({
      score: v.number(),
      completeness: v.number(),
      experienceQuality: v.number(),
      projectQuality: v.number(),
      leadershipQuality: v.number(),
      educationQuality: v.number(),
      certificationCoverage: v.number(),
      skillsCoverage: v.number(),
      improvementFeedback: v.array(v.string()),
    }),
    canonicalSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        confidence: v.number(),
        extractionSource: v.string(),
        surroundingTextSpan: v.string(),
        extractionMethod: v.string(),
      })
    ),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_resumeId", ["resumeId"]),

  // TABLE: job_intelligence (NEW)
  job_intelligence: defineTable({
    jobId: v.id("jobs"),
    requiredSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        isCritical: v.boolean(),
        surroundingTextSpan: v.string(),
      })
    ),
    preferredSkills: v.array(
      v.object({
        name: v.string(),
        category: v.string(),
        isCritical: v.boolean(),
        surroundingTextSpan: v.string(),
      })
    ),
    educationRequirements: v.object({
      degreeRequired: v.string(),
      fieldOfStudy: v.array(v.string()),
      details: v.string(),
    }),
    experienceRequirements: v.object({
      minYears: v.number(),
      seniorityRequired: v.string(),
      details: v.string(),
    }),
    legalRequirements: v.object({
      workAuthorizationRequired: v.string(),
      sponsorshipAvailable: v.boolean(),
    }),
    remotePolicy: v.string(),
    salaryRange: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.string(),
        interval: v.string(),
      })
    ),
    responsibilities: v.array(v.string()),
    createdAt: v.number(),
  })
  .index("by_jobId", ["jobId"]),

  // TABLE: job_matches (UPDATED SCHEMA - BACKWARDS COMPATIBLE)
  job_matches: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    matchingVersion: v.string(),
    fitReasons: v.array(v.string()),
    missingSkills: v.array(v.string()),
    difficulty: v.string(),
    tailoredResumeId: v.optional(v.id("resumes")),
    createdAt: v.number(),
    
    // Phase 4 Extensions (Optional in schema to avoid breaking V1 tests)
    confidence: v.optional(v.number()),
    fitExplanation: v.optional(v.string()),
    breakdown: v.optional(
      v.object({
        Skills: v.number(),
        Experience: v.number(),
        Projects: v.number(),
        Education: v.number(),
        Domain: v.number(),
        Title: v.number(),
        Location: v.number(),
        Leadership: v.number(),
        Dealbreakers: v.number(),
      })
    ),
    skillsComparison: v.optional(
      v.object({
        matched: v.array(v.string()),
        missing: v.array(v.string()),
        transferable: v.array(
          v.object({
            requiredSkill: v.string(),
            candidateSkill: v.string(),
            category: v.string(),
            transferabilityScore: v.number(),
          })
        ),
        criticalMissing: v.array(v.string()),
      })
    ),
    alignments: v.optional(
      v.object({
        education: v.object({ matched: v.boolean(), details: v.string() }),
        experience: v.object({ matched: v.boolean(), requiredYears: v.number(), actualYears: v.number(), details: v.string() }),
        projects: v.object({ relevanceScore: v.number(), details: v.string() }),
        location: v.object({ compatible: v.boolean(), candidateLocation: v.string(), jobLocation: v.string(), details: v.string() }),
      })
    ),
    gapAnalysis: v.optional(
      v.object({
        topMissingSkills: v.array(v.string()),
        topStrengths: v.array(v.string()),
        weaknesses: v.array(v.string()),
        missingCertifications: v.array(v.string()),
        experienceGaps: v.array(v.string()),
        educationGaps: v.array(v.string()),
        projectGaps: v.array(v.string()),
        careerSummary: v.string(),
      })
    ),
    careerAlignment: v.optional(
      v.array(
        v.object({
          path: v.string(),
          score: v.number(),
          reasoning: v.string(),
        })
      )
    ),
    algorithmVersion: v.optional(v.string()),
    weightsVersion: v.optional(v.string()),
    profileVersion: v.optional(v.string()),
    jobVersion: v.optional(v.string()),
    processingTimeMs: v.optional(v.number()),
    cacheStatus: v.optional(v.string()),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_score", ["userId", "matchScore"])
  .index("by_userId_cache", ["userId", "profileVersion", "jobVersion", "algorithmVersion", "weightsVersion"]),

  // TABLE: match_history (NEW)
  match_history: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.number(),
    algorithmVersion: v.string(),
    weightsVersion: v.string(),
    profileVersion: v.string(),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  // TABLE: match_weights (NEW)
  match_weights: defineTable({
    userId: v.string(), // "global" | clerkId
    weights: v.object({
      requiredSkills: v.number(),
      preferredSkills: v.number(),
      experience: v.number(),
      projects: v.number(),
      education: v.number(),
      leadership: v.number(),
      certifications: v.number(),
      domainSimilarity: v.number(),
      titleSimilarity: v.number(),
      locationPreference: v.number(),
      employmentType: v.number(),
    }),
    version: v.string(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"]),
});
```

---

## SECTION 9 — FASTAPI MATCHING SERVICE

FastAPI coordinates matching asynchronously. Calculations remain stateless, relying on HTTP exchanges and updates written back to Convex.

### Directory Structure
```
/backend/app/matching/
├── __init__.py
├── router.py               # Exposes API endpoints
├── service.py              # Matching Orchestrator
├── intelligence.py         # Extracts candidate & job intelligence metadata
├── taxonomy.py             # Synonym mappings & category resolvers
└── engines/                # Isolated calculation engines
    ├── __init__.py
    ├── base.py             # Abstract base engine class
    ├── skills.py           # Skill Engine
    ├── experience.py       # Experience Engine
    ├── projects.py         # Project Engine
    ├── education.py        # Education Engine
    ├── leadership.py       # Leadership Engine
    ├── certifications.py   # Certifications Engine
    ├── technology.py       # Technology Engine
    ├── domain.py           # Domain Engine
    ├── title.py            # Title Similarity Engine
    ├── location.py         # Location Engine
    ├── employment.py       # Employment Engine
    ├── gap.py              # Gap Analysis Engine
    ├── explanation.py      # Explanation Engine
    └── ranking.py          # Ranking coordinator & weights aggregator
```

### Singleton Embedder Pattern
The backend uses local `sentence-transformers` models (`all-MiniLM-L6-v2`) in a singleton pattern. It generates 384-dimensional vector embeddings for job titles and profile summaries once, utilizing cosine similarity queries inside `TitleSimilarityEngine` and `DomainEngine`.

```python
# /backend/app/matching/embedder.py
from sentence_transformers import SentenceTransformer
import threading

class EmbeddingModelSingleton:
    _instance = None
    _lock = threading.Lock()

    @classmethod
    def get_instance(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = SentenceTransformer("all-MiniLM-L6-v2")
        return cls._instance
```

### Cache & Version Verification Strategy
Before executing calculations, the orchestrator queries Convex using the index `by_userId_cache` containing parameters:
* `profileVersion` (calculated as `md5_hash(candidate_intelligence.canonicalSkills + timelines)`)
* `jobVersion` (calculated as `md5_hash(job_intelligence.requiredSkills + description)`)
* `algorithmVersion` (e.g. `v1.0-modular`)
* `weightsVersion` (e.g. `w1.0-default`)

If a record matches all four signature tags, the scoring run returns the cached match database record, setting `cacheStatus: "hit"`. If any parameter changes, the run executes and marks `cacheStatus: "miss"`.

---

## SECTION 10 — API CONTRACTS

### 1. Execute Match Run
* **Route:** `/api/matching/run`
* **Method:** `POST`
* **Auth:** Bearer Token (Clerk JWT)
* **Request Schema:**
```json
{
  "userId": "user_2hK8u19djsK2921ks8",
  "resumeId": "resume_9xK2hJ8s7tY6",
  "jobIds": ["job_3jX92skLpw1", "job_4hN82jsMpw2"]
}
```
* **Response Schema (200 OK):**
```json
{
  "status": "success",
  "matchesProcessed": 2,
  "cacheHits": 1,
  "cacheMisses": 1,
  "results": [
    {
      "jobId": "job_3jX92skLpw1",
      "score": 84.5,
      "tier": "Strong Match",
      "confidence": 0.92,
      "cacheStatus": "hit"
    },
    {
      "jobId": "job_4hN82jsMpw2",
      "score": 58.0,
      "tier": "Growth Opportunity",
      "confidence": 0.88,
      "cacheStatus": "miss"
    }
  ]
}
```

### 2. Retrieve Match Details
* **Route:** `/api/matching/{match_id}`
* **Method:** `GET`
* **Auth:** Bearer Token (Clerk JWT)
* **Response Schema (200 OK):** Returns the full Match Intelligence Object detailed in Section 6.

### 3. Refresh Match Calculation
* **Route:** `/api/matching/refresh`
* **Method:** `POST`
* **Auth:** Bearer Token (Clerk JWT)
* **Request Schema:**
```json
{
  "userId": "user_2hK8u19djsK2921ks8",
  "jobId": "job_3jX92skLpw1",
  "bypassCache": true
}
```
* **Response Schema (200 OK):** Returns the newly calculated Match Intelligence Object.

---

## SECTION 11 — FRONTEND SPECIFICATIONS

The Next.js client renders match results on `/results`. It utilizes the established ATLAS design language, radial dark glows, custom cursors, and GSAP transition effects.

### Results View Grid Wireframe
```
┌────────────────────────────────────────────────────────────────────────┐
│  ATLAS / Active Match Dashboard                                        │
├────────────────────────────────────────────────────────────────────────┤
│  Filters: [Score >= 75]  [Remote Only]  [Category: Backend]            │
├────────────────────────────────────────────────────────────────────────┤
│  Matches Found (14)                                                    │
│                                                                        │
│  ┌───────────────────────────┐  ┌───────────────────────────────────┐  │
│  │ Figma                     │  │ Stripe                            │  │
│  │ SWE Intern - Backend      │  │ Full Stack Engineer (New Grad)    │  │
│  │ Seattle, WA (Hybrid)      │  │ San Francisco, CA (Onsite)        │  │
│  │                           │  │                                   │  │
│  │   84%                     │  │   62%                             │  │
│  │  [ Strong Match ]         │  │  [ Growth Opportunity ]           │  │
│  │  (Confidence: High)       │  │  (Confidence: High)               │  │
│  │                           │  │                                   │  │
│  │  [ View Fit Analysis ]    │  │  [ View Fit Analysis ]            │  │
│  └───────────────────────────┘  └───────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### Components

#### 1. MatchScoreRing (Interactive SVG)
* Renders a circular indicator (using HSL gradient colors) to display match scores.
* Dreams matches (95+) render in HSL cyan/violet gradients.
* Weak matches (<45) render in HSL muted slate gray.
* On hover, GSAP scales the circular stroke width with an elastic bounce animation.

#### 2. Candidate Fit Summary Modal
When a user clicks "View Fit Analysis":
* Opens a glassmorphism card containing the candidate summary.
* Displays the reproducible scorecard breakdown (e.g. `Experience +20`, `Skills +28`, `Location Mismatch -5`).
* Lists skills in classified badges:
  - Green Tag: `Present`
  - Blue Tag: `Transferable` (displays tooltip: "MySQL transfers to requested PostgreSQL")
  - Red Tag: `Missing`
  - Bold Red Tag: `Critical Missing`

#### 3. Gap Analysis Visual Panel
* Lists strengths and weaknesses side-by-side using checkmark and warning icons.
* Shows education degree level and experience years requirements comparison meters.

#### 4. Loading Skeleton States
* Displays pulsing gradient boxes (simulating SVG score rings) during ingestion and matching.

---

## SECTION 12 — PERFORMANCE & SCALING TARGETS

### Target Execution Targets
* **Batch Cosine Matrix Calculations:** 1,000 active jobs matched against a candidate vector must resolve in under 150 milliseconds using optimized NumPy dot-product operations.
* **LLM Enrichment Rate Limits:** The orchestrator limits LLM-based detail analysis to the top 30 jobs. Scoring computations for remaining listings rely entirely on metadata rules and pre-calculated vector comparisons, avoiding API bottlenecks.
* **Real-time Mutation Saves:** Writing ranked scores to the Convex database must resolve in under 400 milliseconds.

### Horizon Scale Blueprint
```
[1,000 Active Jobs]    ──► In-memory NumPy calculations (Stateless FastAPI, <150ms).
[10,000 Active Jobs]   ──► Pre-filter by domain/active flags using Convex indexes.
[100,000+ Active Jobs] ──► Transition to lightweight vector indexes (e.g. LanceDB).
```

---

## SECTION 13 — SECURITY & GROUNDING CONTROLS

### Prevention of Prompt Injection & Score Manipulation
* **Input Validation:** User IDs and resume IDs pass through strict validation layers matching uuid/regex configurations.
* **Weights Guardrails:** weights custom configurations pass checks confirming total sums equal 100, preventing candidates from manipulating scoring bounds.

### Cross-User Data Isolation Constraints
* **Convex Access Rules:** Queries fetching matches must enforce `ctx.auth.getUserIdentity()` checks, ensuring candidates cannot read or modify records belonging to other profiles.

---

## SECTION 14 — REPOSITORY REUSE PLAN

ATLAS reuses existing utilities from the workspace:

### Code Reuse Matrix
* **REUSE `apps/backend/app/services/extractor.py` (Resume-Matcher-main):**
  - Reuse the `check_grounding` and `calculate_confidence` methods to rate candidate profile accuracy and parser completeness.
* **REUSE `backend/app/jobs/dedupe.py` (ATLAS Backend):**
  - Reuse the composite signature generator (`generate_signature`) to tag job descriptions and establish version tokens.
* **MODIFY `convex/schema.ts` (ATLAS Frontend):**
  - Add tables `candidate_intelligence` and `job_intelligence`, and expand fields in `job_matches` to persist match metadata.

---

## SECTION 15 — PHASE LOCK & EXCLUSIONS AUDIT

Implementing the following features in Phase 4 is **PROHIBITED**:

* Semantic Vector Databases (pgvector, LanceDB, Pinecone).
* Cover Letter generators or tailors.
* Automated browser applying loops.
* Mock interview training systems.

### Binary Completion Gates (DoD Metrics)
- [ ] Convex schema upgraded with `candidate_intelligence` and `job_intelligence` tables compiles without error.
- [ ] 14 scoring engines are defined as functional classes inheriting from `BaseEngine`.
- [ ] Synonym normalization dictionary maps keywords cleanly (e.g. `JS` -> `JavaScript`).
- [ ] Match Score (0-100) and Match Confidence (0-100) calculate deterministically.
- [ ] API routes `/api/matching/run` and `/api/matching/{id}` return correct JSON payloads.
- [ ] NumPy cosine similarity matching of 1,000 jobs completes in <150 milliseconds.
- [ ] Next.js results page builds without typescript compile errors.
