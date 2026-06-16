# ATLAS Career Copilot: Architectural Decisions Document (ADR)

This document maps out key architectural decisions, rationale, and design patterns implemented in the ATLAS Career Copilot (Phase 5 & 6).

---

## 1. Separation of Services

### Decision
Implement separate service modules for each Career Copilot feature (`resume_opt.py`, `cover_letter.py`, `interview.py`, `recommendation.py`, `analytics.py`, `opportunity.py`) rather than a single monolithic service.

### Rationale
* **Single Responsibility**: Each service operates on a single specific intelligence area, enhancing maintainability.
* **Testability**: Independent services allow us to mock external LLM calls or Convex databases with absolute precision.
* **Extensibility**: Future features (e.g., audio interview grading) can be added as isolated components without affecting existing code.

---

## 2. LLM Grounding & Pure Algorithm Design

### Decision
LLMs are strictly restricted to generative tasks (drafting sentences, questions). Matching scores, readiness scores, and analytics are calculated via deterministic python code.

### Rationale
* **Score Consistency**: LLMs are non-deterministic, expensive, and slow. Using them for match calculation makes score tracking unpredictable.
* **Explainability**: Using structured rules and the `AlgorithmConfig` configuration ensures we can show the candidate exactly *why* their score is what it is (e.g., missing specific critical skills).

---

## 3. Convex Schema Extension Model

### Decision
Add new entities (`career_profiles`, `resume_versions`, `cover_letters`, `interview_sessions`, `career_recommendations`, `career_analytics`, `opportunity_radar`) under a unified user-anchored layout.

### Rationale
* **Clerk Sync Continuity**: Linking all tables via `userId` or `clerkId` ensures session persistence is maintained.
* **Index Compatibility**: All tables define compound indexes enabling fast query lookups on the frontend.
