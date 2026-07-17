import { fetchWithAuth } from "./client";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface TrackedApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  jobUrl: string;
  status: string;
  appliedAt: number;
  coverLetter?: string;
  atsPlatform?: string;
  appliedVia?: string;
}

export async function listApplications(token: string | null): Promise<TrackedApplication[]> {
  const response = await fetch(`${BACKEND_URL}/api/applications/list`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) return [];
  return response.json();
}

export async function trackApplication(
  token: string | null,
  payload: {
    jobId: string;
    jobTitle: string;
    companyName: string;
    jobUrl: string;
    status?: string;
    coverLetter?: string;
    atsPlatform?: string;
    appliedVia?: string;
  }
) {
  const response = await fetch(`${BACKEND_URL}/api/applications/track`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error('Failed to track application');
  }

  return response.json();
}

export async function updateApplicationStatus(
  token: string | null,
  appId: string,
  status: string
) {
  const response = await fetch(`${BACKEND_URL}/api/applications/${appId}/status`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status })
  });

  if (!response.ok) {
    throw new Error('Failed to update application status');
  }

  return response.json();
}
