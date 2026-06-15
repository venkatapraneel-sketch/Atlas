export interface APIErrorResponse {
  errorCode: string;
  message: string;
  timestamp: number;
  detail: string;
}

export interface IngestionResponse {
  status: "completed" | "failed";
  jobsFetched: number;
  jobsUpserted: number;
  jobsSkipped: number;
  timestamp: number;
}
