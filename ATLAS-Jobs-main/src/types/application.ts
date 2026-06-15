export interface ApplicationRecord {
  _id: string;
  userId: string;
  jobId: string;
  status: "applied" | "viewed" | "interview" | "offered" | "rejected";
  coverLetter?: string;
  deletedAt?: number;
  appliedAt: number;
}
