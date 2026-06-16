import { fetchWithAuth } from "./client";

export async function runMatch(
  token: string | null,
  payload: {
    resumeId: string;
    jobIds: string[];
  }
) {
  return fetchWithAuth("/matching/run", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function refreshMatch(
  token: string | null,
  payload: {
    jobId: string;
    bypassCache?: boolean;
  }
) {
  return fetchWithAuth("/matching/refresh", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
