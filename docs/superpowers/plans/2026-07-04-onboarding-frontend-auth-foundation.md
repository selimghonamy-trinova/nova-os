# Frontend Auth Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mocked frontend auth with real client-side Cognito (SRP) — signup, email-code verify, login, session, token refresh, and route gating — so a real user can create an onboarding org and be routed correctly.

**Architecture:** A config-presence switch (`isCognitoConfigured()`) selects real Cognito vs the existing mock-owner locally. A thin `amazon-cognito-identity-js` wrapper (`lib/auth/cognito.ts`) owns SRP sign-in, confirm, resend, refresh, and `localStorage` token storage. `apiClient` gains lazy on-401 refresh-and-retry. `useAuth` (rewritten) composes a `useMe` (`GET /api/me`) query with the Cognito session; a client `AuthGuard` gates the dashboard by `org.status`. Three `(auth)` pages (signup/verify/login) + an `/onboarding` stub complete the surface. First web test harness (vitest + jsdom + testing-library) added.

**Tech Stack:** Next.js 15 (App Router) + React 19, TanStack Query v5, `amazon-cognito-identity-js`, Zod (`@nova-os/shared` schemas), shadcn/ui, sonner, vitest + jsdom + @testing-library/react.

**Spec:** `docs/superpowers/specs/2026-07-04-onboarding-frontend-auth-foundation-design.md`.

## Global Constraints

- **Config-presence gating:** real Cognito iff `NEXT_PUBLIC_COGNITO_USER_POOL_ID` **and** `NEXT_PUBLIC_COGNITO_CLIENT_ID` are set; otherwise the mock-owner `useAuth` (today's behavior) — local dev must keep working with zero AWS.
- **Cognito library:** `amazon-cognito-identity-js` only. No `aws-amplify`. Public client, **SRP** flow (the pool client has `authFlows.userSrp` and no secret).
- **Token storage:** `localStorage` keys `id_token`, `refresh_token`, `cognito_username`. `id_token` is the API bearer (backend verifies `token_use=id`). Do not rename `id_token` (existing `apiClient` uses it).
- **Refresh policy:** on HTTP `401`, if configured + a refresh token exists, refresh once and retry the request once; else clear tokens + redirect `/login`. Never loop.
- **Forms:** plain controlled `useState` inputs + `@nova-os/shared` Zod (`signupSchema`, `confirmSignupSchema`) for inline validation. **No** `react-hook-form`.
- **Signup provisioning:** the `/signup` page calls backend `POST /api/signup` (server-side org+owner provisioning; web client must never set `custom:org_id`/`custom:role`). `/verify` calls `POST /api/signup/confirm`. Login + refresh use client Cognito SRP.
- **Web imports:** the web app uses the `@/…` path alias and normal TS imports (no `.js` suffixes — that convention is backend-only). Match existing web files.
- **`"use client"`** at the top of every component/hook/page file that uses React hooks or browser APIs.
- **Test runner:** vitest `^4.1.9` (repo standard), jsdom environment, tests co-located as `*.test.ts`/`*.test.tsx`.
- Backend and infra auth are already built; do not modify `POST /api/signup`, `/api/signup/confirm`, `GET /api/me`, or the verifier.

---

## File Structure

**Create:**
- `apps/web/vitest.config.ts` — vitest (jsdom + react + `@/` alias).
- `apps/web/vitest.setup.ts` — `@testing-library/jest-dom` matchers.
- `apps/web/src/lib/auth/config.ts` — `cognitoConfig()` / `isCognitoConfigured()`.
- `apps/web/src/lib/auth/cognito.ts` — Cognito SRP wrapper + token helpers.
- `apps/web/src/lib/hooks/use-me.ts` — `GET /api/me` query hook + `Me` type.
- `apps/web/src/components/layout/auth-guard.tsx` — client route gate.
- `apps/web/src/app/(auth)/signup/page.tsx`, `.../verify/page.tsx`, `.../onboarding/page.tsx` — pages.
- Test files co-located: `config.test.ts`, `cognito.test.ts`, `api-client.test.ts`, `use-auth.test.tsx`, `auth-guard.test.tsx`, page tests as noted.

**Modify:**
- `apps/web/package.json` — add deps + test script.
- `apps/web/src/lib/api-client.ts` — on-401 refresh-retry.
- `apps/web/src/lib/hooks/use-auth.ts` — real + mock modes.
- `apps/web/src/app/(auth)/login/page.tsx` — real SRP login (replace stub).
- `apps/web/src/app/(dashboard)/layout.tsx` — wrap in `AuthGuard`.
- `apps/web/src/components/layout/{sidebar,topbar,role-guard}.tsx` + `app/(dashboard)/home/page.tsx` — `user`-nullable compat guards.
- `infra/lib/auth-stack.ts` — output user pool id + region (Task 9).

---

## Task 1: Web test harness + dependencies

**Files:**
- Modify: `apps/web/package.json`
- Create: `apps/web/vitest.config.ts`, `apps/web/vitest.setup.ts`, `apps/web/src/lib/smoke.test.ts`

**Interfaces:**
- Produces: a working `pnpm --filter @nova-os/web test` (vitest, jsdom) and the new runtime deps `amazon-cognito-identity-js` + `@nova-os/shared` available to `apps/web`.

- [ ] **Step 1: Add dependencies and test script to `apps/web/package.json`**

Add to `"dependencies"`: `"amazon-cognito-identity-js": "^6.3.12"`, `"@nova-os/shared": "workspace:*"`.
Add to `"devDependencies"`: `"vitest": "^4.1.9"`, `"jsdom": "^25.0.0"`, `"@testing-library/react": "^16.1.0"`, `"@testing-library/jest-dom": "^6.6.0"`, `"@testing-library/user-event": "^14.5.0"`, `"@vitejs/plugin-react": "^4.3.0"`.
Change `"test"` script from `"echo 'placeholder'"` to `"vitest run"`.

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: lockfile updates; `amazon-cognito-identity-js` and the vitest packages resolve under `apps/web`.

- [ ] **Step 3: Create `apps/web/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
  },
});
```

- [ ] **Step 4: Create `apps/web/vitest.setup.ts`**

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: Create a smoke test `apps/web/src/lib/smoke.test.ts`**

```ts
import { describe, it, expect } from "vitest";

describe("web test harness", () => {
  it("runs vitest in jsdom", () => {
    expect(typeof window).toBe("object");
    expect(document.createElement("div")).toBeTruthy();
  });
});
```

- [ ] **Step 6: Run the harness**

Run: `pnpm --filter @nova-os/web test`
Expected: PASS (1 test). Confirms vitest + jsdom are wired.

- [ ] **Step 7: Typecheck**

Run: `pnpm --filter @nova-os/web typecheck`
Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add apps/web/package.json apps/web/vitest.config.ts apps/web/vitest.setup.ts apps/web/src/lib/smoke.test.ts pnpm-lock.yaml
git commit -m "test(web): vitest + jsdom + testing-library harness; add cognito + shared deps"
```

---

## Task 2: Cognito config gate

**Files:**
- Create: `apps/web/src/lib/auth/config.ts`, `apps/web/src/lib/auth/config.test.ts`

**Interfaces:**
- Produces: `cognitoConfig(): { userPoolId: string; clientId: string; region: string } | null` and `isCognitoConfigured(): boolean`. Consumed by `cognito.ts`, `api-client.ts`, `use-auth.ts`.

- [ ] **Step 1: Write the failing test `apps/web/src/lib/auth/config.test.ts`**

```ts
import { describe, it, expect, afterEach, vi } from "vitest";
import { cognitoConfig, isCognitoConfigured } from "./config";

// config.ts reads process.env.NEXT_PUBLIC_* (Next inlines these; in tests we stub).
afterEach(() => vi.unstubAllEnvs());

describe("cognito config gate", () => {
  it("returns null and false when pool env is absent", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "");
    expect(cognitoConfig()).toBeNull();
    expect(isCognitoConfigured()).toBe(false);
  });

  it("returns config and true when pool + client are set", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "clientid123");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_REGION", "me-south-1");
    expect(cognitoConfig()).toEqual({
      userPoolId: "me-south-1_abc",
      clientId: "clientid123",
      region: "me-south-1",
    });
    expect(isCognitoConfigured()).toBe(true);
  });

  it("is not configured if only one of pool/client is set", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "");
    expect(isCognitoConfigured()).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- config`
Expected: FAIL — `Cannot find module './config'`.

- [ ] **Step 3: Implement `apps/web/src/lib/auth/config.ts`**

```ts
export interface CognitoConfig {
  userPoolId: string;
  clientId: string;
  region: string;
}

/** Reads NEXT_PUBLIC_COGNITO_* env; returns null unless pool + client are both set. */
export function cognitoConfig(): CognitoConfig | null {
  const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  const clientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID;
  if (!userPoolId || !clientId) return null;
  const region =
    process.env.NEXT_PUBLIC_COGNITO_REGION || userPoolId.split("_")[0] || "me-south-1";
  return { userPoolId, clientId, region };
}

export function isCognitoConfigured(): boolean {
  return cognitoConfig() !== null;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @nova-os/web test -- config`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/auth/config.ts apps/web/src/lib/auth/config.test.ts
git commit -m "feat(web): cognito config-presence gate"
```

---

## Task 3: Cognito SRP service wrapper

**Files:**
- Create: `apps/web/src/lib/auth/cognito.ts`, `apps/web/src/lib/auth/cognito.test.ts`

**Interfaces:**
- Consumes: `cognitoConfig()` (Task 2).
- Produces:
  - `signIn(email: string, password: string): Promise<{ idToken: string; refreshToken: string }>`
  - `confirmSignUp(email: string, code: string): Promise<void>`
  - `resendCode(email: string): Promise<void>`
  - `refreshSession(): Promise<string>` (returns new id token; throws if none)
  - `signOutClient(): void`
  - Token helpers: `getIdToken(): string | null`, `getRefreshToken(): string | null`, `storeTokens(t: { idToken: string; refreshToken: string; username: string }): void`, `clearTokens(): void`
  - `CognitoAuthError` (Error subclass with `.code`).

- [ ] **Step 1: Write the failing test `apps/web/src/lib/auth/cognito.test.ts`**

```tsx
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Mock the SDK BEFORE importing the module under test.
const authenticateUser = vi.fn();
const confirmRegistration = vi.fn();
const resendConfirmationCode = vi.fn();
const refreshSessionFn = vi.fn();

vi.mock("amazon-cognito-identity-js", () => {
  class CognitoUserPool {
    constructor(public data: unknown) {}
  }
  class CognitoUser {
    constructor(public data: { Username: string; Pool: unknown }) {}
    authenticateUser = authenticateUser;
    confirmRegistration = confirmRegistration;
    resendConfirmationCode = resendConfirmationCode;
    refreshSession = refreshSessionFn;
  }
  class AuthenticationDetails {
    constructor(public data: unknown) {}
  }
  class CognitoRefreshToken {
    constructor(public data: { RefreshToken: string }) {}
  }
  return { CognitoUserPool, CognitoUser, AuthenticationDetails, CognitoRefreshToken };
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
  vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "clientid123");
  vi.stubEnv("NEXT_PUBLIC_COGNITO_REGION", "me-south-1");
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

function fakeSession() {
  return {
    getIdToken: () => ({ getJwtToken: () => "id.jwt.token" }),
    getRefreshToken: () => ({ getToken: () => "refresh.token" }),
  };
}

describe("cognito service", () => {
  it("signIn resolves tokens and stores them", async () => {
    authenticateUser.mockImplementation((_details, callbacks) => callbacks.onSuccess(fakeSession()));
    const { signIn, getIdToken, getRefreshToken } = await import("./cognito");
    const res = await signIn("o@x.com", "pw");
    expect(res).toEqual({ idToken: "id.jwt.token", refreshToken: "refresh.token" });
    expect(getIdToken()).toBe("id.jwt.token");
    expect(getRefreshToken()).toBe("refresh.token");
    expect(localStorage.getItem("cognito_username")).toBe("o@x.com");
  });

  it("signIn rejects with a coded error on failure", async () => {
    authenticateUser.mockImplementation((_details, callbacks) =>
      callbacks.onFailure({ code: "NotAuthorizedException", message: "bad" }),
    );
    const { signIn } = await import("./cognito");
    await expect(signIn("o@x.com", "wrong")).rejects.toMatchObject({ code: "NotAuthorizedException" });
  });

  it("confirmSignUp resolves on success", async () => {
    confirmRegistration.mockImplementation((_code, _force, cb) => cb(null, "SUCCESS"));
    const { confirmSignUp } = await import("./cognito");
    await expect(confirmSignUp("o@x.com", "123456")).resolves.toBeUndefined();
  });

  it("confirmSignUp rejects with a coded error", async () => {
    confirmRegistration.mockImplementation((_code, _force, cb) =>
      cb({ code: "CodeMismatchException", message: "no" }, null),
    );
    const { confirmSignUp } = await import("./cognito");
    await expect(confirmSignUp("o@x.com", "000000")).rejects.toMatchObject({ code: "CodeMismatchException" });
  });

  it("refreshSession refreshes using stored refresh token + username", async () => {
    localStorage.setItem("id_token", "old");
    localStorage.setItem("refresh_token", "refresh.token");
    localStorage.setItem("cognito_username", "o@x.com");
    refreshSessionFn.mockImplementation((_token, cb) => cb(null, fakeSession()));
    const { refreshSession, getIdToken } = await import("./cognito");
    const next = await refreshSession();
    expect(next).toBe("id.jwt.token");
    expect(getIdToken()).toBe("id.jwt.token");
  });

  it("refreshSession throws when no refresh token is stored", async () => {
    const { refreshSession } = await import("./cognito");
    await expect(refreshSession()).rejects.toBeInstanceOf(Error);
  });

  it("clearTokens removes all three keys", async () => {
    localStorage.setItem("id_token", "a");
    localStorage.setItem("refresh_token", "b");
    localStorage.setItem("cognito_username", "c");
    const { clearTokens } = await import("./cognito");
    clearTokens();
    expect(localStorage.getItem("id_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
    expect(localStorage.getItem("cognito_username")).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- cognito`
Expected: FAIL — `Cannot find module './cognito'`.

- [ ] **Step 3: Implement `apps/web/src/lib/auth/cognito.ts`**

```ts
import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoRefreshToken,
  type CognitoUserSession,
} from "amazon-cognito-identity-js";
import { cognitoConfig } from "./config";

const ID_TOKEN = "id_token";
const REFRESH_TOKEN = "refresh_token";
const USERNAME = "cognito_username";

export class CognitoAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "CognitoAuthError";
    this.code = code;
  }
}

function pool(): CognitoUserPool {
  const cfg = cognitoConfig();
  if (!cfg) throw new CognitoAuthError("NotConfigured", "Cognito is not configured");
  return new CognitoUserPool({ UserPoolId: cfg.userPoolId, ClientId: cfg.clientId });
}

function userFor(email: string): CognitoUser {
  return new CognitoUser({ Username: email, Pool: pool() });
}

function tokensFrom(session: CognitoUserSession): { idToken: string; refreshToken: string } {
  return {
    idToken: session.getIdToken().getJwtToken(),
    refreshToken: session.getRefreshToken().getToken(),
  };
}

export function storeTokens(t: { idToken: string; refreshToken: string; username: string }): void {
  localStorage.setItem(ID_TOKEN, t.idToken);
  localStorage.setItem(REFRESH_TOKEN, t.refreshToken);
  localStorage.setItem(USERNAME, t.username);
}

export function getIdToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(ID_TOKEN);
}

export function getRefreshToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_TOKEN);
}

export function clearTokens(): void {
  localStorage.removeItem(ID_TOKEN);
  localStorage.removeItem(REFRESH_TOKEN);
  localStorage.removeItem(USERNAME);
}

export function signIn(email: string, password: string): Promise<{ idToken: string; refreshToken: string }> {
  const user = userFor(email);
  const details = new AuthenticationDetails({ Username: email, Password: password });
  return new Promise((resolve, reject) => {
    user.authenticateUser(details, {
      onSuccess: (session) => {
        const t = tokensFrom(session);
        storeTokens({ ...t, username: email });
        resolve(t);
      },
      onFailure: (err) => reject(new CognitoAuthError(err.code || "AuthError", err.message || "Sign-in failed")),
    });
  });
}

export function confirmSignUp(email: string, code: string): Promise<void> {
  const user = userFor(email);
  return new Promise((resolve, reject) => {
    user.confirmRegistration(code, true, (err) => {
      if (err) return reject(new CognitoAuthError(err.code || "ConfirmError", err.message || "Confirm failed"));
      resolve();
    });
  });
}

export function resendCode(email: string): Promise<void> {
  const user = userFor(email);
  return new Promise((resolve, reject) => {
    user.resendConfirmationCode((err) => {
      if (err) return reject(new CognitoAuthError(err.code || "ResendError", err.message || "Resend failed"));
      resolve();
    });
  });
}

export function refreshSession(): Promise<string> {
  const refreshToken = getRefreshToken();
  const username = typeof window === "undefined" ? null : localStorage.getItem(USERNAME);
  if (!refreshToken || !username) {
    return Promise.reject(new CognitoAuthError("NoRefreshToken", "No refresh token available"));
  }
  const user = userFor(username);
  return new Promise((resolve, reject) => {
    user.refreshSession(new CognitoRefreshToken({ RefreshToken: refreshToken }), (err, session) => {
      if (err || !session) {
        return reject(new CognitoAuthError(err?.code || "RefreshError", err?.message || "Refresh failed"));
      }
      const t = tokensFrom(session);
      storeTokens({ ...t, username });
      resolve(t.idToken);
    });
  });
}

export function signOutClient(): void {
  const username = typeof window === "undefined" ? null : localStorage.getItem(USERNAME);
  if (username) {
    try {
      userFor(username).signOut();
    } catch {
      /* pool may be unconfigured; ignore */
    }
  }
  clearTokens();
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @nova-os/web test -- cognito`
Expected: PASS (7 tests).

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @nova-os/web typecheck` → no errors.

```bash
git add apps/web/src/lib/auth/cognito.ts apps/web/src/lib/auth/cognito.test.ts
git commit -m "feat(web): amazon-cognito-identity-js SRP wrapper + token storage"
```

---

## Task 4: apiClient lazy on-401 refresh-and-retry

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/lib/api-client.test.ts`

**Interfaces:**
- Consumes: `isCognitoConfigured()` (Task 2); `getIdToken`, `getRefreshToken`, `refreshSession`, `clearTokens` (Task 3).
- Produces: unchanged `apiClient<T>(path, options)` signature; new 401 behavior.

- [ ] **Step 1: Write the failing test `apps/web/src/lib/api-client.test.ts`**

```ts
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- api-client`
Expected: FAIL (behavior not yet implemented; refresh never called).

- [ ] **Step 3: Rewrite `apps/web/src/lib/api-client.ts`**

```ts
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
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @nova-os/web test -- api-client`
Expected: PASS (3 tests).

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @nova-os/web typecheck` → no errors.

```bash
git add apps/web/src/lib/api-client.ts apps/web/src/lib/api-client.test.ts
git commit -m "feat(web): apiClient lazy on-401 refresh-and-retry"
```

---

## Task 5: useMe query + useAuth rewrite (mock + real) + consumer compat

**Files:**
- Create: `apps/web/src/lib/hooks/use-me.ts`
- Modify: `apps/web/src/lib/hooks/use-auth.ts`
- Modify: `apps/web/src/components/layout/{sidebar,topbar,role-guard}.tsx`, `apps/web/src/app/(dashboard)/home/page.tsx`
- Create: `apps/web/src/lib/hooks/use-auth.test.tsx`

**Interfaces:**
- Consumes: `apiClient` (Task 4); `isCognitoConfigured` (Task 2); `getIdToken`, `signIn`, `confirmSignUp`, `resendCode`, `signOutClient` (Task 3).
- Produces:
  - `Me` type + `useMe()` (TanStack Query) in `use-me.ts`.
  - `useAuth()` returning `{ user: User | null, org: Me["org"] | null, integrations: Me["integrations"] | null, status: OrgStatus | null, isAuthenticated: boolean, isLoading: boolean, login, confirm, resend, logout }`.
  - `User` keeps `{ email, role, orgId, name }` (back-compat) plus this hook is the sole source of `status`.

- [ ] **Step 1: Create `apps/web/src/lib/hooks/use-me.ts`**

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { getIdToken } from "@/lib/auth/cognito";

export type OrgStatus = "onboarding" | "active" | "inactive";

export interface Me {
  user: { firstName: string; lastName: string; email: string; role: string };
  org: { id: string; name: string; status: OrgStatus };
  integrations: { shopify: boolean; meta: boolean; bosta: boolean };
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiClient<Me>("/api/me"),
    enabled: typeof window !== "undefined" && !!getIdToken(),
    staleTime: 60_000,
    retry: false,
  });
}
```

- [ ] **Step 2: Write the failing test `apps/web/src/lib/hooks/use-auth.test.tsx`**

```tsx
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import React from "react";

let configured = false;
vi.mock("@/lib/auth/config", () => ({ isCognitoConfigured: () => configured }));

const getIdToken = vi.fn<() => string | null>(() => null);
vi.mock("@/lib/auth/cognito", () => ({
  getIdToken: () => getIdToken(),
  signIn: vi.fn(),
  confirmSignUp: vi.fn(),
  resendCode: vi.fn(),
  signOutClient: vi.fn(),
}));

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  configured = false;
  getIdToken.mockReturnValue(null);
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe("useAuth", () => {
  it("mock mode returns the hardcoded active owner", async () => {
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.role).toBe("owner");
    expect(result.current.status).toBe("active");
  });

  it("real mode with a token loads /api/me and derives the user + status", async () => {
    configured = true;
    getIdToken.mockReturnValue("id.token");
    apiClient.mockResolvedValueOnce({
      user: { firstName: "Sara", lastName: "N", email: "s@x.com", role: "owner" },
      org: { id: "org-1", name: "Azalee", status: "onboarding" },
      integrations: { shopify: true, meta: false, bosta: false },
    });
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user?.name).toBe("Sara N");
    expect(result.current.user?.orgId).toBe("org-1");
    expect(result.current.status).toBe("onboarding");
    expect(result.current.integrations?.shopify).toBe(true);
  });

  it("real mode with no token is unauthenticated and does not call /api/me", async () => {
    configured = true;
    getIdToken.mockReturnValue(null);
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(apiClient).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- use-auth`
Expected: FAIL — new `useAuth` shape not implemented.

- [ ] **Step 4: Rewrite `apps/web/src/lib/hooks/use-auth.ts`**

```ts
"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isCognitoConfigured } from "@/lib/auth/config";
import {
  getIdToken,
  signIn as cognitoSignIn,
  confirmSignUp as cognitoConfirm,
  resendCode as cognitoResend,
  signOutClient,
} from "@/lib/auth/cognito";
import { useMe, type OrgStatus, type Me } from "@/lib/hooks/use-me";

export type UserRole = "owner" | "operations" | "finance" | "viewer";

export interface User {
  email: string;
  role: UserRole;
  orgId: string;
  name: string;
}

export interface AuthState {
  user: User | null;
  org: Me["org"] | null;
  integrations: Me["integrations"] | null;
  status: OrgStatus | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  confirm: (email: string, code: string) => Promise<void>;
  resend: (email: string) => Promise<void>;
  logout: () => void;
}

const MOCK_USER: User = {
  email: "owner@azalee.com",
  role: "owner",
  orgId: "00000000-0000-0000-0000-000000000001",
  name: "Azalee Owner",
};

export function useAuth(): AuthState {
  const queryClient = useQueryClient();
  const configured = isCognitoConfigured();
  const hasToken = typeof window !== "undefined" && !!getIdToken();
  const me = useMe(); // no-ops (disabled) unless configured + token

  const login = useCallback(async (email: string, password: string) => {
    await cognitoSignIn(email, password);
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const confirm = useCallback((email: string, code: string) => cognitoConfirm(email, code), []);
  const resend = useCallback((email: string) => cognitoResend(email), []);

  const logout = useCallback(() => {
    signOutClient();
    queryClient.clear();
    if (typeof window !== "undefined") window.location.href = "/login";
  }, [queryClient]);

  // Mock mode: preserve today's behavior (always the active owner).
  if (!configured) {
    return {
      user: MOCK_USER,
      org: { id: MOCK_USER.orgId, name: "Azalee", status: "active" },
      integrations: { shopify: true, meta: true, bosta: true },
      status: "active",
      isAuthenticated: true,
      isLoading: false,
      login,
      confirm,
      resend,
      logout,
    };
  }

  // Real mode.
  if (!hasToken) {
    return {
      user: null, org: null, integrations: null, status: null,
      isAuthenticated: false, isLoading: false, login, confirm, resend, logout,
    };
  }

  const data = me.data;
  const user: User | null = data
    ? {
        email: data.user.email,
        role: data.user.role as UserRole,
        orgId: data.org.id,
        name: `${data.user.firstName} ${data.user.lastName}`.trim(),
      }
    : null;

  return {
    user,
    org: data?.org ?? null,
    integrations: data?.integrations ?? null,
    status: data?.org.status ?? null,
    isAuthenticated: !!user,
    isLoading: me.isLoading,
    login,
    confirm,
    resend,
    logout,
  };
}
```

> Note: `signup` is not on `useAuth` — the signup page calls backend `POST /api/signup` directly via `apiClient` (spec §4.2). Keeping `useAuth` to session concerns.

- [ ] **Step 5: Add `user`-nullable compat guards to the four consumers**

In each of `apps/web/src/components/layout/sidebar.tsx`, `topbar.tsx`, `role-guard.tsx`, and `apps/web/src/app/(dashboard)/home/page.tsx`, immediately after `const { user, ... } = useAuth();` add:

```ts
  if (!user) return null;
```

(These render only under the dashboard, which Task 6 gates with `AuthGuard`, so `user` is guaranteed present at runtime; the guard satisfies the now-nullable type.) In `role-guard.tsx` place the `if (!user) return null;` before the `hasAccess(user.role, …)` call.

- [ ] **Step 6: Run tests + typecheck**

Run: `pnpm --filter @nova-os/web test -- use-auth`
Expected: PASS (3 tests).
Run: `pnpm --filter @nova-os/web typecheck`
Expected: no errors (the four consumers now compile against `User | null`).

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib/hooks/use-me.ts apps/web/src/lib/hooks/use-auth.ts apps/web/src/lib/hooks/use-auth.test.tsx apps/web/src/components/layout/sidebar.tsx apps/web/src/components/layout/topbar.tsx apps/web/src/components/layout/role-guard.tsx "apps/web/src/app/(dashboard)/home/page.tsx"
git commit -m "feat(web): real+mock useAuth backed by /api/me; user-nullable compat guards"
```

---

## Task 6: AuthGuard route gating + dashboard integration

**Files:**
- Create: `apps/web/src/components/layout/auth-guard.tsx`, `apps/web/src/components/layout/auth-guard.test.tsx`
- Modify: `apps/web/src/app/(dashboard)/layout.tsx`

**Interfaces:**
- Consumes: `useAuth()` (Task 5).
- Produces: `<AuthGuard>{children}</AuthGuard>` — renders children only when authenticated + `status==="active"`; redirects otherwise.

- [ ] **Step 1: Write the failing test `apps/web/src/components/layout/auth-guard.test.tsx`**

```tsx
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const auth: { isLoading: boolean; isAuthenticated: boolean; status: string | null } = {
  isLoading: false, isAuthenticated: false, status: null,
};
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => auth }));

beforeEach(() => {
  replace.mockClear();
  auth.isLoading = false; auth.isAuthenticated = false; auth.status = null;
});

describe("AuthGuard", () => {
  it("renders children when authenticated and active", async () => {
    auth.isAuthenticated = true; auth.status = "active";
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    expect(screen.getByText("app")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects to /login when not authenticated", async () => {
    auth.isAuthenticated = false;
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByText("app")).not.toBeInTheDocument();
  });

  it("redirects to /onboarding when status is onboarding", async () => {
    auth.isAuthenticated = true; auth.status = "onboarding";
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("shows nothing but does not redirect while loading", async () => {
    auth.isLoading = true;
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("app")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- auth-guard`
Expected: FAIL — `Cannot find module './auth-guard'`.

- [ ] **Step 3: Implement `apps/web/src/components/layout/auth-guard.tsx`**

```tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/hooks/use-auth";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace("/login");
    } else if (status === "onboarding") {
      router.replace("/onboarding");
    }
  }, [isAuthenticated, isLoading, status, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!isAuthenticated || status !== "active") return null;
  return <>{children}</>;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @nova-os/web test -- auth-guard`
Expected: PASS (4 tests).

- [ ] **Step 5: Wrap the dashboard in `AuthGuard` — rewrite `apps/web/src/app/(dashboard)/layout.tsx`**

```tsx
"use client";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { AuthGuard } from "@/components/layout/auth-guard";
import { useAuth } from "@/lib/hooks/use-auth";

function DashboardChrome({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return null; // AuthGuard guarantees a user before this renders
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar role={user.role} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 md:p-6 pb-20 md:pb-6">{children}</main>
      </div>
      <MobileNav role={user.role} />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <DashboardChrome>{children}</DashboardChrome>
    </AuthGuard>
  );
}
```

- [ ] **Step 6: Typecheck + commit**

Run: `pnpm --filter @nova-os/web typecheck` → no errors.

```bash
git add apps/web/src/components/layout/auth-guard.tsx apps/web/src/components/layout/auth-guard.test.tsx "apps/web/src/app/(dashboard)/layout.tsx"
git commit -m "feat(web): AuthGuard route gating by org.status; gate dashboard"
```

---

## Task 7: Signup + Verify pages

**Files:**
- Create: `apps/web/src/app/(auth)/signup/page.tsx`, `apps/web/src/app/(auth)/verify/page.tsx`
- Create: `apps/web/src/app/(auth)/signup/signup.test.tsx`

**Interfaces:**
- Consumes: `apiClient` (Task 4); `signupSchema`, `confirmSignupSchema` from `@nova-os/shared`; `useAuth().resend` (Task 5); shadcn `Card`/`Input`/`Button`/`Label`; `sonner` `toast`.
- Produces: `/signup` and `/verify` routes.

- [ ] **Step 1: Write the failing test `apps/web/src/app/(auth)/signup/signup.test.tsx`**

```tsx
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

beforeEach(() => { push.mockClear(); apiClient.mockReset(); });

describe("SignupPage", () => {
  it("shows a validation error for a short password and does not call the API", async () => {
    const { default: SignupPage } = await import("./page");
    render(<SignupPage />);
    await userEvent.type(screen.getByLabelText(/first name/i), "Sara");
    await userEvent.type(screen.getByLabelText(/last name/i), "N");
    await userEvent.type(screen.getByLabelText(/company/i), "Azalee");
    await userEvent.type(screen.getByLabelText(/email/i), "s@x.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "short");
    await userEvent.type(screen.getByLabelText(/confirm/i), "short");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(apiClient).not.toHaveBeenCalled();
    expect(await screen.findByText(/at least 8/i)).toBeInTheDocument();
  });

  it("submits valid input and navigates to verify", async () => {
    apiClient.mockResolvedValueOnce({ ok: true });
    const { default: SignupPage } = await import("./page");
    render(<SignupPage />);
    await userEvent.type(screen.getByLabelText(/first name/i), "Sara");
    await userEvent.type(screen.getByLabelText(/last name/i), "N");
    await userEvent.type(screen.getByLabelText(/company/i), "Azalee");
    await userEvent.type(screen.getByLabelText(/email/i), "s@x.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "Sup3r!secret");
    await userEvent.type(screen.getByLabelText(/confirm/i), "Sup3r!secret");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() =>
      expect(apiClient).toHaveBeenCalledWith("/api/signup", expect.objectContaining({ method: "POST" })),
    );
    expect(push).toHaveBeenCalledWith("/verify?email=s%40x.com");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- signup`
Expected: FAIL — `Cannot find module './page'`.

- [ ] **Step 3: Implement `apps/web/src/app/(auth)/signup/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { signupSchema } from "@nova-os/shared";
import { apiClient } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", company: "", email: "", password: "" });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = signupSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    if (form.password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      await apiClient("/api/signup", { method: "POST", body: JSON.stringify(parsed.data) });
      router.push(`/verify?email=${encodeURIComponent(form.email)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Signup failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Create your Nova OS account</h1>
          <p className="text-sm text-muted-foreground">Start connecting your store data.</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" value={form.firstName} onChange={set("firstName")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" value={form.lastName} onChange={set("lastName")} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="company">Company name</Label>
            <Input id="company" value={form.company} onChange={set("company")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email} onChange={set("email")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={form.password} onChange={set("password")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input id="confirmPassword" type="password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Creating…" : "Create account"}
          </Button>
        </form>
        <p className="text-sm text-center text-muted-foreground">
          Already have an account? <Link href="/login" className="underline">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Implement `apps/web/src/app/(auth)/verify/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { confirmSignupSchema } from "@nova-os/shared";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function VerifyPage() {
  const router = useRouter();
  const email = useSearchParams().get("email") ?? "";
  const { resend } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = confirmSignupSchema.safeParse({ email, code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid code");
      return;
    }
    setSubmitting(true);
    try {
      await apiClient("/api/signup/confirm", { method: "POST", body: JSON.stringify(parsed.data) });
      toast.success("Email verified — please sign in");
      router.push(`/login?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend() {
    try {
      await resend(email);
      toast.success("Code resent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend code");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Verify your email</h1>
          <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to {email}.</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="space-y-1">
            <Label htmlFor="code">Verification code</Label>
            <Input id="code" inputMode="numeric" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Verifying…" : "Verify"}
          </Button>
        </form>
        <Button variant="ghost" className="w-full" onClick={onResend}>Resend code</Button>
      </Card>
    </div>
  );
}
```

- [ ] **Step 5: Run tests + typecheck**

Run: `pnpm --filter @nova-os/web test -- signup`
Expected: PASS (2 tests).
Run: `pnpm --filter @nova-os/web typecheck` → no errors.

- [ ] **Step 6: Commit**

```bash
git add "apps/web/src/app/(auth)/signup/page.tsx" "apps/web/src/app/(auth)/verify/page.tsx" "apps/web/src/app/(auth)/signup/signup.test.tsx"
git commit -m "feat(web): signup + verify pages (Zod-validated, backend-provisioned)"
```

---

## Task 8: Login page (SRP) + onboarding stub

**Files:**
- Modify: `apps/web/src/app/(auth)/login/page.tsx` (replace stub)
- Create: `apps/web/src/app/(auth)/onboarding/page.tsx`, `apps/web/src/app/(auth)/login/login.test.tsx`

**Interfaces:**
- Consumes: `useAuth().login` (Task 5); `next/navigation`; shadcn primitives.
- Produces: `/login` real SRP form; `/onboarding` stub page.

- [ ] **Step 1: Write the failing test `apps/web/src/app/(auth)/login/login.test.tsx`**

```tsx
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const push = vi.fn();
const replace = vi.fn();
const get = vi.fn(() => "");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => ({ get }),
}));

const login = vi.fn();
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => ({ login }) }));

beforeEach(() => { push.mockClear(); replace.mockClear(); login.mockReset(); });

describe("LoginPage", () => {
  it("signs in and navigates home on success", async () => {
    login.mockResolvedValueOnce(undefined);
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "pw");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(login).toHaveBeenCalledWith("o@x.com", "pw"));
    expect(replace).toHaveBeenCalledWith("/home");
  });

  it("shows an inline error on wrong credentials", async () => {
    login.mockRejectedValueOnce(Object.assign(new Error("Incorrect"), { code: "NotAuthorizedException" }));
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "bad");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/incorrect email or password/i)).toBeInTheDocument();
  });

  it("redirects unconfirmed users to verify", async () => {
    login.mockRejectedValueOnce(Object.assign(new Error("nope"), { code: "UserNotConfirmedException" }));
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "pw");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/verify?email=o%40x.com"));
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @nova-os/web test -- login`
Expected: FAIL — stub page has no form.

- [ ] **Step 3: Implement `apps/web/src/app/(auth)/login/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const prefill = useSearchParams().get("email") ?? "";
  const { login } = useAuth();
  const [email, setEmail] = useState(prefill);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.replace("/home");
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "UserNotConfirmedException") {
        router.push(`/verify?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(
        code === "NotAuthorizedException" || code === "UserNotFoundException"
          ? "Incorrect email or password"
          : err instanceof Error ? err.message : "Sign-in failed",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Sign in to Nova OS</h1>
        </div>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="text-sm text-center text-muted-foreground">
          New here? <Link href="/signup" className="underline">Create an account</Link>
        </p>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Implement the stub `apps/web/src/app/(auth)/onboarding/page.tsx`**

```tsx
"use client";

import { Card } from "@/components/ui/card";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-2 text-center">
        <h1 className="text-xl font-semibold">Let&apos;s connect your data</h1>
        <p className="text-sm text-muted-foreground">
          The onboarding wizard is coming soon.
        </p>
      </Card>
    </div>
  );
}
```

- [ ] **Step 5: Run tests + typecheck**

Run: `pnpm --filter @nova-os/web test -- login`
Expected: PASS (3 tests).
Run: `pnpm --filter @nova-os/web typecheck` → no errors.

- [ ] **Step 6: Full web suite + build**

Run: `pnpm --filter @nova-os/web test`
Expected: all tests pass (Tasks 1–8).
Run: `pnpm --filter @nova-os/web build`
Expected: Next build succeeds (all new routes compile).

- [ ] **Step 7: Commit**

```bash
git add "apps/web/src/app/(auth)/login/page.tsx" "apps/web/src/app/(auth)/onboarding/page.tsx" "apps/web/src/app/(auth)/login/login.test.tsx"
git commit -m "feat(web): real SRP login page + error mapping; onboarding stub"
```

---

## Task 9: Surface Cognito config from infra

**Files:**
- Modify: `infra/lib/auth-stack.ts`
- Modify: `infra/test/stacks.test.ts`

**Interfaces:**
- Produces: CloudFormation outputs for the user pool id + region (client id is already output) so `NEXT_PUBLIC_COGNITO_*` can be injected at deploy.

- [ ] **Step 1: Add the failing assertion to `infra/test/stacks.test.ts`**

In the existing `describe("CDK Stacks", …)` block, add:

```ts
  it("AuthStack outputs the user pool id and region for the web client", () => {
    const app = new cdk.App();
    const stack = new AuthStack(app, "TestAuthOut", { env: { account: "123", region: "me-south-1" } });
    const t = Template.fromStack(stack);
    const outputs = t.findOutputs("*");
    const keys = Object.keys(outputs);
    expect(keys).toContain("UserPoolIdOut");
    expect(keys).toContain("CognitoRegionOut");
  });
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter infra test`
Expected: FAIL — outputs `UserPoolIdOut`/`CognitoRegionOut` not found.

- [ ] **Step 3: Add the outputs in `infra/lib/auth-stack.ts`**

After the existing `new cdk.CfnOutput(this, "UserPoolClientId", …)`, add:

```ts
    new cdk.CfnOutput(this, "UserPoolIdOut", {
      value: this.userPool.userPoolId,
    });
    new cdk.CfnOutput(this, "CognitoRegionOut", {
      value: this.region,
    });
```

(Use the existing `this.userPool` field name — match the property already declared on the stack. If the pool is a local `const userPool`, output `userPool.userPoolId` instead.)

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter infra test`
Expected: PASS (all infra tests, including the new one).
Run: `pnpm --filter infra run synth`
Expected: succeeds.

- [ ] **Step 5: Commit**

```bash
git add infra/lib/auth-stack.ts infra/test/stacks.test.ts
git commit -m "feat(infra): output Cognito user pool id + region for the web client"
```

---

## Notes for the implementer

- **`amazon-cognito-identity-js` version:** if `^6.3.12` is unavailable, use the latest `6.x`. The callback shapes used (`authenticateUser({onSuccess,onFailure})`, `confirmRegistration(code, forceAlias, cb)`, `resendConfirmationCode(cb)`, `refreshSession(token, cb)`, `session.getIdToken().getJwtToken()`, `session.getRefreshToken().getToken()`) are stable across `6.x`.
- **`@nova-os/shared` client import:** `next.config.ts` already lists it under `transpilePackages`; Task 1 adds it as a workspace dependency so the import resolves and typechecks. Ensure `pnpm --filter @nova-os/shared build` has run at least once (its `dist/` backs the import) — the repo's known stale-dist gotcha.
- **act() warnings:** wrap state-updating awaits in tests with `waitFor` (as shown). The harness sets `globals: true`, but tests import `describe/it/expect/vi` explicitly for clarity — keep that consistent.
- **Do not** move tokens to cookies or add `middleware.ts` — explicitly out of scope (spec §10).
- **Known follow-ups (Plan 6, the wizard):** rebuild `use-integrations.ts` against the real `/install`·`/connect`·`/bosta`·`/onboarding/complete` endpoints; add the `/api/me` ad-account-readiness field; replace the stale `(auth)/setup` wizard; fill the `/onboarding` stub.
