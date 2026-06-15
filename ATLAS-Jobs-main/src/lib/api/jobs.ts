import { fetchWithAuth } from "./client";

export async function triggerJobIngestion(
  token: string | null,
  source: string = "Simplify",
  limit: number = 100
) {
  return fetchWithAuth("/pipeline/ingest", token, {
    method: "POST",
    body: JSON.stringify({ source, limit }),
  });
}
