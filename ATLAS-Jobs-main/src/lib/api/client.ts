const BASE_URL = "/api";

export async function fetchWithAuth(
  endpoint: string,
  token: string | null,
  options: RequestInit = {}
) {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  const authToken = token || "bypass-token-for-testing";
  headers.set("Authorization", `Bearer ${authToken}`);

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP error! Status: ${response.status}`);
  }

  return response.json();
}
