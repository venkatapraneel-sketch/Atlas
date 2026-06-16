# ATLAS Career Copilot: Frontend Architecture Specification

This document details the architecture, routing, component hierarchy, state management, layouts, navigation, animations, and future extensibility points for the ATLAS Career Copilot frontend, acting as a production-grade blueprint for Phase 5 & 6 UI implementation.

---

## 1. Directory Structure & File Hierarchy

All Career Copilot pages are located under `/ATLAS-Jobs-main/src/app/(app)/career/` to preserve layout inheritance and routing consistency.

```
/src/app/(app)/career/
├── layout.tsx                       # Career Layout (sidebar, navigation dock)
├── page.tsx                         # Career Dashboard (overall copilot home)
├── resume-studio/
│   ├── page.tsx                     # Resume Optimizer suggestions dashboard
│   ├── history/
│   │   └── page.tsx                 # Resume version logs
│   └── compare/
│       └── page.tsx                 # Side-by-side version comparator
├── cover-letters/
│   └── page.tsx                     # Cover letter generation workspace
├── interview/
│   └── page.tsx                     # Mock Interview prep module & grading dashboard
├── analytics/
│   └── page.tsx                     # Detailed charts (30d, 90d, 1y, interactive)
├── recommendations/
│   └── page.tsx                     # Actionable prioritized improvement tasks
├── opportunities/
│   └── page.tsx                     # Opportunity Radar alert notifications list
├── applications/
│   └── page.tsx                     # Kanban Application Tracker dashboard
└── company/
    └── [id]/
        └── page.tsx                 # Company specific intelligence & tips
```

---

## 2. Navigation & Layouts

### Sub-Layout: `career/layout.tsx`
Extends the core layout to mount a clean, contextual sidebar.
* **Layout Design**: Minimalist container leveraging the HSL slate design tokens, consistent with the core dark theme.
* **Floating Dock Integration**: Sub-links are mapped into a floating sub-navigation dock on mobile and an left-anchored panel on desktop, supporting keyboard shortcuts (`Alt + 1` to `Alt + 8`).
* **Breadcrumb Navigation**: Dynamic breadcrumbs synced to current segment headers.

---

## 3. Pages & Features Specifications

### 3.1. Career Dashboard (`/career`)
The home dashboard aggregates Career Copilot telemetry.
* **Overall Score Card**: A circular radial progress animation representing the candidate's `overallCareerScore`.
* **Sub-Metrics Grid**:
  * *Resume Quality*: ATS score estimate out of 100 with click-action to open Resume Studio.
  * *Interview Readiness*: Score derived from graded mock prep answers.
  * *Profile Completeness*: Linear indicator reflecting fields verified.
  * *Career Health*: Dynamic mathematical gauge of overall alignment profile.
* **Opportunity Feed Card**: Aggregates top 3 high-score match alerts with dismissal triggers.
* **Analytics Preview**: A mini line chart mapping historical score growth.

### 3.2. Resume Studio (`/career/resume-studio`)
Replaces flat editing with interactive optimization workspaces.
* **Suggestion Inspector Card**:
  * Left side displays current bullet points.
  * Right side offers optimization suggestions (ATS score, keyword impact, rewrite details).
  * Actions: `Accept` (updates profile state), `Reject`, `Edit` (opens overlay editor), and `Regenerate` (LLM-driven query based on target job).
* **Comparative Diff View (`/career/resume-studio/compare`)**:
  * Side-by-side presentation showing additions highlighted in soft green (`#10b981`) and removals in soft red (`#ef4444`).
  * Calculates changes dynamically on the client side using the Monaco Editor diff library or lightweight CSS grid overlays.

### 3.3. Cover Letter Workspace (`/career/cover-letters`)
* **Workspace Split Layout**:
  * Left panel: Configuration (target job selector, template style selector: *confident*, *professional*, *concise*, tone settings).
  * Right panel: Fully interactive textarea editor showing generated letter content.
* **History Dropdown**: Quickly load older versions or restore from draft saves.

### 3.4. Mock Interview Prep (`/career/interview`)
* **Prep Mode Selector**: Select category focus (behavioral, technical, company-specific, resume projects).
* **Answer Form & Timer**:
  * Large textarea with character constraints.
  * Minimalist countdown stopwatch supporting time limits.
* **Grading Feedback Panel**:
  * Renders overall readiness score, strong answers, and improvement critiques.
  * STAR structure coaching hints appear inline for sub-threshold scores.

### 3.5. Application Tracker Kanban (`/career/applications`)
* **Board Layout**: Drag-and-drop columns corresponding to statuses: *Saved*, *Applied*, *OA*, *Interview*, *Offer*, *Rejected*.
* **State Updates**: Leverages React optimistic updates to instantaneously move cards and trigger background Convex mutations.

### 3.6. Career Analytics & Charts (`/career/analytics`)
* **Chart Containers**: Responsive wrappers using `Recharts` or lightweight SVG graphs mapping:
  * Application velocity (applications submitted over time).
  * Conversion rates (Response Rate, Interview Rate, Offer Rate).
  * Skill coverage growth index.
* **Filtering Triggers**: HSL-colored toggle badges for `30 Days`, `90 Days`, `1 Year`, `All Time`.

---

## 4. State Management & Hooks

All requests strictly bind to Convex schemas and reactive client hooks:
* **Candidate Context Hook (`useCandidateContext`)**: Reads `matching:getCandidateIntelligence` caching local candidate profile variables.
* **Optimistic Mutation wrappers**: Wrap status shifts in tracker boards to handle transient network delays without locking the UI.
* **Draft Auto-save hooks**: Runs interval checks to cache active cover letters and interview sessions to Convex tables before exit.

---

## 5. Animations & Interaction Language

* **GSAP Transitions**:
  * Card hover transforms: subtle upward translation (`y: -4`, scale `1.01`) with smooth ease (`power2.out`).
  * Screen entry: stagger animation for dashboard metrics (`opacity: 0 -> 1`, `y: 20 -> 0`, stagger `0.05s`).
* **Loading Shimmers**: Premium skeleton cards with moving CSS gradients mimicking HSL slate patterns.
* **Radial Counters**: Dynamic counter ticks for metrics (`0` to value) on initial mount.

---

## 6. Future Extension Points

1. **Voice Answer Audio Recording**:
   * Designed to support media recording APIs directly under `interview_sessions` for text transcription.
2. **Calendar Sync Integrations**:
   * Ready to register upcoming interview schedules to third-party providers.
