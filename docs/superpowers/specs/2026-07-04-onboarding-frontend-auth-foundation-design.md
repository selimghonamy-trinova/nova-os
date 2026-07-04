# Onboarding Frontend Auth Foundation — Design Spec

**Date:** 2026-07-04
**Status:** Approved (brainstorming); pending implementation plan.
**Depends on:** Onboarding backend (Plans 1–4 on branch `2026-06-30-onboarding`) — Cognito pool + verifier, `POST /api/signup`, `POST /api/signup/confirm`, `GET /api/me`, and the integration connect endpoints are all built and reviewed.
**Feeds:** Plan 6 — Onboarding Wizard (the 4-step stepper), which builds directly on this foundation.

Parent spec: `docs/superpowers/specs/2026-06-30-onboarding-design.md` (§6.4 Session/app gating, §10 UI/UX). This spec is the frontend half of that spec's phase 3 ("real Cognito auth … frontend auth hook + login/verify/signup pages"), carved out as its own plan because the wizard depends on it.

---

## 1. Overview

The Nova OS backend now supports real multi-tenant auth (Cognito id-token verification, RLS, per-tenant secrets), but **the frontend is still fully mocked**: `use-auth.ts` returns a hardcoded `owner`, `login/page.tsx` is a one-line stub, there is no Cognito client dependency, no `middleware.ts`, and route protection is client-side only. This plan replaces the mock with real client-side Cognito auth so a real person can sign up, verify their email, log in, and be routed correctly — without which the onboarding wizard cannot function.

### Goals
- Real client-side Cognito **SRP** login, self-signup, and email-code confirmation.
- A real `useAuth` backed by the Cognito session + `GET /api/me`.
- `apiClient` attaches the real id token and transparently refreshes it on expiry.
- Client-side **route gating** by `org.status` (`onboarding` → wizard; `active` → app; unauthenticated → login).
- **Local dev keeps working with zero AWS** (mock fallback), matching the backend's dev-bypass.
- The repo's first **web test harness**, with the auth logic unit-tested.

### Non-goals (this spec — deferred to Plan 6, the wizard)
- The 4-step onboarding wizard UI (Shopify / Meta + ad-account picker / Bosta / Review & Finish).
- Rewriting the untracked `apps/web/src/lib/hooks/use-integrations.ts` (it currently targets non-existent endpoints — `/api/integrations`, `/api/integrations/shopify/oauth/initiate` — and must be rebuilt against the real `/install`·`/connect`·`/bosta`·`/onboarding/complete` endpoints, in Plan 6).
- The ad-account-readiness signal in `GET /api/me` (Plan 6 needs it because `integrations.meta` currently reads `true` on token-stored even before an ad account is picked, which the `/complete` gate now requires).
- Retiring the stale `(auth)/setup/page.tsx` wizard (Plan 6 replaces it).

### Non-changes (already built; this plan does not touch them)
- Backend: `POST /api/signup`, `POST /api/signup/confirm`, `GET /api/me`, the `aws-jwt-verify` verifier, `authMiddleware`/`devAuthMiddleware`.
- Infra: the Cognito user pool + app client. Verified: the app client has `authFlows: { userSrp: true }` and **no client secret** (public client) — so browser SRP via `amazon-cognito-identity-js` works with no infra change.

---

## 2. Decisions (from brainstorming, 2026-07-04)

1. **Scope split:** frontend auth foundation (this plan) is separate from the onboarding wizard (Plan 6). The wizard depends on this; each ships as working, testable software.
2. **Cognito client library:** `amazon-cognito-identity-js` (focused official SRP lib; small bundle; we own token storage). Not Amplify (too heavy / wants to own storage), not hand-rolled `USER_PASSWORD_AUTH` (less secure, more code).
3. **Local dev:** **config-presence gated.** Real Cognito when `NEXT_PUBLIC_COGNITO_USER_POOL_ID` + `NEXT_PUBLIC_COGNITO_CLIENT_ID` are set; otherwise mock-owner fallback (today's behavior). Mirrors the backend's `isDev` split.
4. **Route gating:** **client-side guard** (extends the existing `RoleGuard` effect-redirect pattern). No `middleware.ts` / cookies — tokens stay in `localStorage`, which edge middleware cannot read. Accepts a brief redirect flash, covered by a loading state.
5. **Token refresh:** **lazy on-401 refresh-and-retry-once** in `apiClient`. Store `id_token` (for API calls; backend verifies `token_use=id`) + `refresh_token` (for refresh) in `localStorage`.
6. **Forms:** plain controlled `useState` inputs + `@nova-os/shared` Zod schemas (`signupSchema`, `confirmSignupSchema`) for inline validation — **matches the existing codebase form convention**; no new `react-hook-form` dependency introduced.
7. **Testing:** introduce the repo's first web test harness (**vitest + jsdom + @testing-library/react**); unit-test the logic modules with `amazon-cognito-identity-js` mocked.

---

## 3. Scope boundary (Plan 5 vs Plan 6)

| Concern | Plan 5 (this) | Plan 6 (wizard) |
|---|---|---|
| Cognito client service | ✅ build | consume |
| `useAuth` (real + mock) | ✅ build | consume |
| `apiClient` token + refresh | ✅ build | — |
| `/signup`, `/verify`, `/login` pages | ✅ build | — |
| Route gating (`AuthGuard`) | ✅ build | — |
| `/onboarding` route | **stub page** (so the gate resolves) | ✅ real wizard |
| Web test harness | ✅ establish | extend |
| `use-integrations.ts` (real endpoints) | — | ✅ rebuild |
| Ad-account picker + `/api/me` readiness | — | ✅ |
| Retire stale `(auth)/setup` | — | ✅ replace |

---

## 4. Architecture & components

All paths under `apps/web/src`.

### 4.1 Config gate — `lib/auth/config.ts`
- `cognitoConfig()` → `{ userPoolId, clientId, region } | null` from `NEXT_PUBLIC_COGNITO_USER_POOL_ID` / `NEXT_PUBLIC_COGNITO_CLIENT_ID` / `NEXT_PUBLIC_COGNITO_REGION`.
- `isCognitoConfigured()` → boolean. The single source of the mock-vs-real switch, used by `useAuth`, `apiClient`, and the auth pages.

### 4.2 Cognito service — `lib/auth/cognito.ts`
Thin wrapper over `amazon-cognito-identity-js` (constructs one `CognitoUserPool` from `cognitoConfig()`), exposing promise-based functions and keeping the SDK's callback API out of the rest of the app:
- `signUp({ email, password, firstName, lastName })` — used when Cognito is configured. (Note: the **backend** `POST /api/signup` is the primary provisioning path — it creates the org + Cognito user + owner row and Cognito emails the code. The client `signUp` is the fallback/direct path; the signup page calls the backend endpoint, not client `signUp`, so the org is created. See §5.)
- `confirmSignUp(email, code)` → wraps `CognitoUser.confirmRegistration`.
- `resendCode(email)` → `resendConfirmationCode`.
- `signIn(email, password)` → SRP via `CognitoUser.authenticateUser(AuthenticationDetails)`; on success returns the `CognitoUserSession` and stores tokens.
- `refreshSession()` → uses the stored refresh token → `CognitoUser.refreshSession`; stores the new id token; returns it (or throws).
- `getSession()` → current session / null.
- `signOut()` → `CognitoUser.signOut` + clear stored tokens.
- Token helpers: `storeTokens({ idToken, refreshToken })`, `getIdToken()`, `getRefreshToken()`, `clearTokens()` — `localStorage` keys `id_token`, `refresh_token` (the `id_token` key matches the existing `apiClient`).

> **Signup path clarification:** the `/signup` page calls the backend `POST /api/signup` (so the tenant org + owner are provisioned server-side, and org_id/role are set by admin APIs — the anti-spoofing design from the parent spec §6.2). Cognito then emails the verification code. The client Cognito `signUp` wrapper exists for completeness/testing but is **not** the page's primary call. `/verify` calls backend `POST /api/signup/confirm`; `/login` and post-verify sign-in use client SRP `signIn`.

### 4.3 `apiClient` — `lib/api-client.ts` (modify)
Preserve the current signature and base-URL logic. Change the `401` path: if `isCognitoConfigured()` and a refresh token exists → `await refreshSession()` → on success, update the `Authorization` header and **retry the request once**; on failure (or no refresh token, or mock mode) → clear tokens + redirect `/login` (today's behavior). Guard against infinite loops (retry at most once per call).

### 4.4 `useAuth` — `lib/hooks/use-auth.ts` (rewrite)
- **Mock mode** (`!isCognitoConfigured()`): return today's hardcoded `owner` (`isAuthenticated: true`, `isLoading: false`, `status: "active"`) so local dev is unchanged.
- **Real mode:** compose a `useMe` query (`GET /api/me`, `enabled` only when an id token exists) with the Cognito session. Exposes:
  `{ user: {firstName,lastName,email,role} | null, org: {id,name,status} | null, integrations: {shopify,meta,bosta} | null, role, status, isAuthenticated, isLoading, login(email,password), signup(payload), confirm(email,code), resend(email), logout() }`.
  `logout()` clears tokens, clears the query cache, redirects `/login`.
- `useMe` lives in `lib/hooks/use-me.ts` (standard TanStack Query hook calling `apiClient<Me>("/api/me")`), so `useAuth` and later screens share it.

### 4.5 Route gating — `components/layout/auth-guard.tsx`
Client component, same shape as `RoleGuard` (reads `useAuth`, redirects in `useEffect`, renders a loading state until resolved):
- not authenticated → `router.replace("/login")`.
- authenticated + `org.status === "onboarding"` → `router.replace("/onboarding")`.
- authenticated + `org.status === "active"` → render children (the app).
Mounted in the `(dashboard)` layout. The `(auth)` pages do the inverse: if already authenticated, redirect into the app / onboarding. In mock mode the guard treats the user as authenticated + active (app renders; `/login`·`/signup` redirect inward).

### 4.6 Pages (route group `(auth)`)
- `signup/page.tsx` — First name, Last name, Company, Email, Password (+ confirm). Inline validation via `signupSchema.safeParse`. Submit → `POST /api/signup` → navigate `/verify?email=<email>`. Surfaces the backend `409` (duplicate email) inline.
- `verify/page.tsx` — 6-digit code (`confirmSignupSchema`). Submit → `POST /api/signup/confirm` → then route to `/login` with a "verified — please sign in" notice. (The password isn't held across navigation, so we don't auto-sign-in from `/verify`; this keeps the password out of client state.) Resend link → `resendCode`. Maps `CodeMismatch`/`ExpiredCode`/`LimitExceeded` to inline messages.
- `login/page.tsx` (replace stub) — Email + Password → client SRP `signIn`. On success the gate routes by status. Error states: `NotAuthorized` (wrong credentials) inline; `UserNotConfirmed` → redirect `/verify?email=`.
- `onboarding/page.tsx` — **stub** ("Onboarding coming soon" placeholder) so the gate's `onboarding → /onboarding` redirect resolves; replaced by Plan 6.

Built with shadcn `Card`/`Input`/`Button`/`Label`/`Badge`, `cn()`, `sonner` toasts, matching existing screens. Full-screen centered wrappers like the current `(auth)` pages.

---

## 5. Data flow

```
/signup ──POST /api/signup──▶ backend creates org(status=onboarding)+Cognito user+owner row; Cognito emails code
   │                          (org_id/role set server-side; web client cannot set them)
   ▼
/verify?email= ──POST /api/signup/confirm──▶ ConfirmSignUp ──▶ /login ("verified, sign in")
   ▼
/login ──client SRP signIn──▶ CognitoUserSession → store id_token + refresh_token
   ▼
useMe ──GET /api/me (Bearer id_token)──▶ { user, org:{status}, integrations }
   ▼
AuthGuard: org.status==="onboarding" → /onboarding (Plan 6 wizard)
                         "active"     → app
   │
   └─ every apiClient call attaches id_token; on 401 → refreshSession → retry once → else /login
```

---

## 6. Local vs prod behavior

- **Local (`pnpm dev`, no `NEXT_PUBLIC_COGNITO_*`):** `isCognitoConfigured()` is false → `useAuth` returns the mock owner (`active`), `apiClient` keeps today's 401 behavior, auth pages redirect into the app. Zero AWS, unchanged DX. Backend `devAuthMiddleware` continues to hardcode matching claims.
- **Deployed (pool env present):** real SRP flow, real `/api/me`, real gating and refresh.

The CDK `AuthStack` already outputs `UserPoolClientId`; the plan will also surface the pool id + region so they can be injected as `NEXT_PUBLIC_COGNITO_*` at build/deploy time.

---

## 7. Error handling

| Situation | Handling |
|---|---|
| Duplicate email (signup) | backend `409` → inline "email already registered" + link to `/login` |
| `CodeMismatchException` / `ExpiredCodeException` (verify) | inline error + **Resend code** |
| `LimitExceededException` (resend/verify) | inline backoff notice (matches backend `429`) |
| `NotAuthorizedException` (login) | inline "incorrect email or password" |
| `UserNotConfirmedException` (login) | redirect `/verify?email=` |
| Network / unknown | `sonner` toast; action re-enabled |
| Token refresh fails | clear tokens + redirect `/login` |

Every async action disables its button + shows a spinner while pending (four-state convention preserved).

---

## 8. Testing

Introduce **vitest + jsdom + @testing-library/react** in `apps/web` (first web tests in the repo; wire `apps/web` `test` script to `vitest run`). Test the logic where correctness lives, with `amazon-cognito-identity-js` mocked (no network):

- **`lib/auth/config.ts`** — configured vs not, based on env presence.
- **`lib/auth/cognito.ts`** — `confirmSignUp`, `signIn` (success + `NotAuthorized` + `UserNotConfirmed`), `refreshSession` (success + failure), token store/clear. SDK mocked.
- **`lib/api-client.ts`** — 401 → refresh → retry → success; 401 → refresh fails → clear + redirect; mock mode unchanged; retry-at-most-once.
- **`lib/hooks/use-auth.ts`** — mode switching (mock vs configured), `useMe` gating on token presence, `logout` clears cache.
- **Component (light):** the three forms render validation errors and map the key Cognito/backend errors to the copy above.

Keep pages thin so the tested modules carry the behavior.

---

## 9. Env & config

New client env (public — `NEXT_PUBLIC_` prefixed, safe to expose):
- `NEXT_PUBLIC_COGNITO_USER_POOL_ID`
- `NEXT_PUBLIC_COGNITO_CLIENT_ID`
- `NEXT_PUBLIC_COGNITO_REGION`

New dependency: `amazon-cognito-identity-js`. New dev dependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom` (versions aligned with the repo's existing `vitest ^4.x` where applicable).

---

## 10. Security considerations

- Public SRP client (no secret) is correct for a browser app; the password never leaves the client except through Cognito's SRP handshake. Backend never sees the password after `SignUp` (parent spec §6.2).
- `id_token` in `localStorage` (XSS surface) is the accepted trade-off consistent with the existing `apiClient`; mitigated by the app being first-party with no third-party script injection points. Revisit (httpOnly cookies + edge middleware) is explicitly out of scope and noted for a future hardening pass.
- The web client still cannot set `custom:org_id` / `custom:role` (locked down in the pool config) — org/role come only from the backend admin APIs, preserving the anti-spoofing property.

---

## 11. Open questions

None blocking. Known future work (not this plan): httpOnly-cookie token storage + edge middleware hardening; the Plan 6 `/api/me` ad-account-readiness field.
