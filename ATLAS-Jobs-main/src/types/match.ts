export interface JobMatch {
  _id: string;
  userId: string;
  jobId: string;
  matchScore: number;
  matchingVersion: string;
  fitReasons: string[];
  missingSkills: string[];
  difficulty: "easy" | "medium" | "hard" | "very_hard";
  tailoredResumeId?: string;
  createdAt: number;
}
