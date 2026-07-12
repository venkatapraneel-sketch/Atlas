export interface JobMatch {
  _id: string;
  userId: string;
  jobId: string;
  matchScore: number;
  matchingVersion: string;
  fitReasons: string[];
  missingSkills: string[];
  difficulty: "easy" | "medium" | "hard" | "very_hard" | "very_easy";
  tailoredResumeId?: string;
  createdAt: number;

  // Phase 4 Extensions
  confidence?: number;
  fitExplanation?: string;
  breakdown?: {
    Skills: number;
    Experience: number;
    Projects: number;
    Education: number;
    Domain: number;
    Title: number;
    Location: number;
    Leadership: number;
    Dealbreakers: number;
  };
  skillsComparison?: {
    matched: string[];
    missing: string[];
    transferable: Array<{
      requiredSkill: string;
      candidateSkill: string;
      category: string;
      transferabilityScore: number;
    }>;
    criticalMissing: string[];
  };
  alignments?: {
    education: { matched: boolean; details: string };
    experience: { matched: boolean; requiredYears: number; actualYears: number; details: string };
    projects: { relevanceScore: number; details: string };
    location: { compatible: boolean; candidateLocation: string; jobLocation: string; details: string };
  };
  gapAnalysis?: {
    topMissingSkills: string[];
    topStrengths: string[];
    weaknesses: string[];
    missingCertifications: string[];
    experienceGaps: string[];
    educationGaps: string[];
    projectGaps: string[];
    careerSummary: string;
  };
  careerAlignment?: Array<{
    path: string;
    score: number;
    reasoning: string;
  }>;
  extractionConfidence?: {
    level: 'low' | 'estimated';
    reason?: string;
  } | null;
}

