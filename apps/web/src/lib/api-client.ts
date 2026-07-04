import { isCognitoConfigured } from "./auth/config";
import { getIdToken, refreshSession, clearTokens } from "./auth/cognito";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

function buildUrl(path: string, params?: Record<string, string>): URL {
  const url = new URL(`${API_URL}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, v);
    }
  }
  return url;
}

function redirectToLogin(): void {
  clearTokens();
  if (typeof window !== "undefined") window.location.href = "/login";
}

export async function apiClient<T>(
  path: string,
  options: RequestInit & { params?: Record<string, string> } = {}
): Promise<T> {
  const { params, ...fetchOptions } = options;
  const url = buildUrl(path, params);

  const doFetch = (token: string | null) =>
    fetch(url, {
      ...fetchOptions,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
    });

  let res = await doFetch(getIdToken());

  if (res.status === 401) {
    if (isCognitoConfigured()) {
      try {
        const next = await refreshSession();
        res = await doFetch(next); // retry once
      } catch {
        redirectToLogin();
        throw new Error("Unauthorized");
      }
    }
    if (res.status === 401) {
      redirectToLogin();
      throw new Error("Unauthorized");
    }
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Request failed" }));
    const msg = error.message || `API error ${res.status}`;
    console.error(`[API ${res.status}] ${fetchOptions.method || "GET"} ${path}:`, msg);
    throw new Error(msg);
  }

  return res.json();
}
