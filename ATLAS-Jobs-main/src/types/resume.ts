export interface CandidateProfile {
  summary: string;
  experienceYears: number;
  skills: string[];
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string;
    years: string;
  }>;
  projects: Array<{
    name: string;
    description: string;
    technologies: string[];
  }>;
}

export interface ResumeRecord {
  _id: string;
  userId: string;
  fileName: string;
  rawText: string;
  fileStorageId?: string;
  isTailored: boolean;
  jobId?: string;
  status: "processing" | "ready" | "failed";
  deletedAt?: number;
  createdAt: number;
}
