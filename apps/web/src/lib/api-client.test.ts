import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const refreshSession = vi.fn();
const clearTokens = vi.fn();
let idToken: string | null = "id.token";
let refreshToken: string | null = "refresh.token";

vi.mock("./auth/cognito", () => ({
  getIdToken: () => idToken,
  getRefreshToken: () => refreshToken,
  refreshSession: (...a: unknown[]) => refreshSession(...a),
  clearTokens: (...a: unknown[]) => clearTokens(...a),
}));

let configured = true;
vi.mock("./auth/config", () => ({ isCognitoConfigured: () => configured }));

beforeEach(() => {
  configured = true;
  idToken = "id.token";
  refreshToken = "refresh.token";
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn());
  // jsdom provides window.location; stub href assignment
  Object.defineProperty(window, "location", { value: { href: "" }, writable: true });
});
afterEach(() => vi.unstubAllGlobals());

function jsonResponse(status: number, body: unknown) {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

describe("apiClient 401 handling", () => {
  it("refreshes and retries once on 401, then returns data", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: "expired" }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    refreshSession.mockResolvedValueOnce("new.id.token");
    const { apiClient } = await import("./api-client");
    const data = await apiClient<{ ok: boolean }>("/api/me");
    expect(refreshSession).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data).toEqual({ ok: true });
  });

  it("clears tokens and redirects when refresh fails", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { message: "expired" }));
    refreshSession.mockRejectedValueOnce(new Error("refresh failed"));
    const { apiClient } = await import("./api-client");
    await expect(apiClient("/api/me")).rejects.toThrow();
    expect(clearTokens).toHaveBeenCalledOnce();
    expect(window.location.href).toBe("/login");
  });

  it("does not attempt refresh in mock mode (unconfigured)", async () => {
    configured = false;
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { message: "expired" }));
    const { apiClient } = await import("./api-client");
    await expect(apiClient("/api/me")).rejects.toThrow();
    expect(refreshSession).not.toHaveBeenCalled();
    expect(window.location.href).toBe("/login");
  });
});
