import { fetchWithAuth } from "./client";

export async function runSemanticMatch(
  token: string | null,
  payload: {
    userId: string;
    profileEmbedding: number[];
    jobs: Array<{ id: string; embedding: number[] }>;
  }
) {
  return fetchWithAuth("/matching/run", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
