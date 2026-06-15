import { fetchWithAuth } from "./client";

export async function processResume(
  token: string | null,
  fileStorageId: string,
  userId: string
) {
  return fetchWithAuth("/resume/process", token, {
    method: "POST",
    body: JSON.stringify({ fileStorageId, userId }),
  });
}

export async function tailorResume(
  token: string | null,
  payload: {
    userId: string;
    jobId: string;
    profile: any;
    jobDescription: string;
  }
) {
  return fetchWithAuth("/resume/tailor", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
