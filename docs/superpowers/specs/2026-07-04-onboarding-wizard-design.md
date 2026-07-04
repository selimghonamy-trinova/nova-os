# Onboarding Wizard — Design

**Date:** 2026-07-04
**Branch:** `2026-06-30-onboarding`
**Status:** Approved (pending spec review)
**Builds on:** Plan 4 (integration connect-flows), Plan 5 (frontend auth foundation)

## Goal

Give a newly-signed-up org (`status: "onboarding"`) a `/onboarding` screen that walks
them through connecting **Shopify** (OAuth), **Meta** (OAuth + ad-account selection),
and **Bosta** (API key), then flips the org to `status: "active"` and drops them into
the dashboard.

## Context & constraints (from the existing codebase)

- **AuthGuard** (Plan 5) already redirects any authenticated org with
  `status === "onboarding"` to `/onboarding`, and renders the dashboard only when
  `status === "active"`. The current `/onboarding` is a placeholder stub.
- **`/api/me`** (unchanged by this plan) returns
  `integrations: { shopify, meta, bosta }` as booleans derived from secret-ARN
  presence. It powers app-wide auth (`useAuth`) and must stay stable.
- **Completion guard** — `PATCH /api/onboarding/complete` (`requireRole("settings","rw")`)
  flips `status` to `active` only when **all four** of `shopifySecretArn`,
  `metaSecretArn`, `metaAdAccountId`, `bostaSecretArn` are set; otherwise `400 incomplete`.
- **Connect endpoints (Plan 4):**
  - Shopify: `GET /install?shop=<*.myshopify.com>` (`requireRole`, 302→consent),
    `GET /callback` (public; signed `state` + HMAC; success →
    `redirect ${APP_BASE_URL}/onboarding?shopify=connected`).
  - Meta: `GET /connect` (`requireRole`, 302→login), `GET /callback` (public; signed
    `state`; success → `redirect …/onboarding?meta=connected`),
    `GET /ad-accounts` (`requireRole` → `{ accounts }`),
    `POST /ad-account` (`requireRole`, `{ adAccountId }` → `{ ok: true }`).
  - Bosta: `POST /` (`requireRole`, `{ apiKey }` → `{ ok: true }` | `400 invalid_key`).

### The architectural problem this design resolves

The OAuth **initiate** endpoints (`/install`, `/connect`) are behind `requireRole`, so
they require the Cognito **`Authorization: Bearer <id_token>`** header. But the token
lives in `localStorage` and is only attached by `apiClient` — a **top-level browser
navigation** (which OAuth requires to reach the provider's consent page) cannot attach
that header. So `window.location = ".../install"` hits API Gateway's Cognito authorizer,
401s, and never redirects to the provider.

**Resolution (decided):** the initiate endpoints **return the authorize URL as JSON**
(kept behind `requireRole`); the wizard fetches via `apiClient` (bearer attached) and
itself performs `window.location.href = authorizeUrl`. The public callbacks are unchanged.

## Decisions

1. **JSON-return initiate.** `/install` and `/connect` return `{ authorizeUrl }` instead
   of `302`. Callbacks unchanged.
2. **Dedicated status endpoint.** New `GET /api/onboarding/status` is the wizard's single
   resumable source of truth (keeps `/api/me` / `useAuth` stable and carries the Meta
   ad-account sub-state that `/api/me` cannot express).
3. **Single-page checklist layout.** Three status-driven provider cards + one Finish
   button — resumable across the full-page OAuth redirects, unlike a linear stepper.
4. **Callbacks redirect on failure.** On error, callbacks redirect to
   `/onboarding?<provider>=error&reason=<code>` instead of rendering JSON, so the wizard
   can surface the message (notably the Shopify `409 conflict`).

## Architecture

### Backend changes

**Unit B1 — Shopify initiate returns JSON.**
`GET /api/integrations/shopify/install` — keep `requireRole("settings","rw")` and the
`*.myshopify.com` validation (`400 invalid_shop` stays JSON). Replace the final
`c.redirect(buildInstallUrl(...))` with `c.json({ authorizeUrl: buildInstallUrl(...) })`.

**Unit B2 — Meta initiate returns JSON.**
`GET /api/integrations/meta/connect` — keep `requireRole`. Replace
`c.redirect(buildLoginUrl(...))` with `c.json({ authorizeUrl: buildLoginUrl(...) })`.

**Unit B3 — Onboarding status endpoint (new).**
`GET /api/onboarding/status`, `requireRole("settings","r")`. Reads the caller's org row
(RLS-scoped) and returns:
```jsonc
{
  "shopify": { "connected": true,  "shopDomain": "azalee.myshopify.com" },
  "meta":    { "connected": true,  "adAccountSelected": false, "adAccountId": null },
  "bosta":   { "connected": false },
  "canComplete": false
}
```
- `shopify.connected = !!shopifySecretArn`; `shopDomain = organizations.shopifyDomain`.
- `meta.connected = !!metaSecretArn`; `adAccountSelected = !!metaAdAccountId`;
  `adAccountId = organizations.metaAdAccountId`.
- `bosta.connected = !!bostaSecretArn`.
- `canComplete = shopify.connected && meta.connected && adAccountSelected && bosta.connected`
  (mirrors `/complete`'s guard exactly).

The ad-account **name** is not persisted; the wizard shows the id on resume and the
human-readable name only while the picker's `/ad-accounts` list is loaded in-session.

**Unit B4 — Callbacks redirect on failure.**
In `shopify.ts` and `meta.ts` callbacks, replace the error `c.json(...)` returns with
`c.redirect(\`${process.env.APP_BASE_URL}/onboarding?<provider>=error&reason=<code>\`)`:
- Shopify: `409 conflict → reason=conflict`; `invalid_hmac`/`invalid_state → reason=invalid`;
  `invalid_shop → reason=invalid_shop`.
- Meta: `invalid_state → reason=invalid`.
Success redirects (`?<provider>=connected`) are unchanged.

### Frontend changes

**Unit F1 — `apps/web/src/lib/hooks/use-onboarding.ts`** (replaces the speculative
untracked `use-integrations.ts`, which is deleted):
- `useOnboardingStatus()` — `useQuery(["onboarding","status"], GET /api/onboarding/status)`.
- `startShopify(shop)` — `apiClient` `GET /install?shop=…` → `{ authorizeUrl }` →
  `window.location.href = authorizeUrl`.
- `startMeta()` — `apiClient` `GET /connect` → `{ authorizeUrl }` → navigate.
- `useMetaAdAccounts(enabled)` — `useQuery(["onboarding","ad-accounts"], GET /ad-accounts)`,
  enabled when Meta is connected and the picker is shown.
- `useSelectAdAccount()` — `useMutation(POST /ad-account { adAccountId })` →
  invalidate `["onboarding","status"]`.
- `useConnectBosta()` — `useMutation(POST /integrations/bosta { apiKey })` →
  invalidate status; surfaces `invalid_key`.
- `useCompleteOnboarding()` — `useMutation(PATCH /onboarding/complete)` →
  invalidate `["me"]` → `router.replace("/home")`.

**Unit F2 — `apps/web/src/app/(auth)/onboarding/page.tsx`** (replaces the stub):
- If `useAuth().status === "active"`, `router.replace("/home")` (don't show the wizard to
  an already-onboarded org).
- Reads `useOnboardingStatus()`; renders the three cards + Finish.
- On mount, parse `?<provider>=connected|error(&reason=…)`: show a success/error toast,
  then clean the query via `history.replaceState`.
- Finish button disabled until `status.canComplete`; on click →
  `useCompleteOnboarding()`.

**Unit F3 — provider cards** (`apps/web/src/components/onboarding/`):
- `shopify-card.tsx` — `*.myshopify.com` input + Connect (`startShopify`); when connected,
  ✓ + shop domain.
- `meta-card.tsx` — Connect (`startMeta`); once connected, an ad-account `Select`
  (from `useMetaAdAccounts`) + Save (`useSelectAdAccount`); when `adAccountSelected`, ✓.
- `bosta-card.tsx` — API-key input + Connect (`useConnectBosta`); inline `invalid_key`
  error; when connected, ✓.

Cards are split for isolation and independent testing; each takes its slice of the status
object + the relevant hook.

## Data flow

`page.tsx` → `use-onboarding` hooks → `apiClient` → API.

- **OAuth leg:** card Connect → initiate fn (`apiClient`, bearer) → `{ authorizeUrl }` →
  full-page `window.location` nav → provider consent → provider → our public callback →
  `redirect /onboarding?x=connected|error` → `page.tsx` re-reads status → card updates.
- **In-page legs (Bosta, ad-account):** mutation → invalidate `["onboarding","status"]` →
  card re-renders from fresh status.
- **Finish:** `PATCH /complete` → `{ status: "active" }` → invalidate `["me"]` (so `useAuth`
  re-derives `status: "active"`) → `router.replace("/home")` → AuthGuard now admits the
  dashboard.

## Error handling

- Bosta `400 invalid_key` → inline message under the API-key input.
- `?shopify=error&reason=conflict` → toast + inline "This store is already connected to
  another account." Other `reason` values → generic "Couldn't connect, please try again."
- `canComplete` gates Finish, so `/complete`'s `400 incomplete` is defensive only (still
  handled with a generic error toast).
- Status query error → the wizard shows a retryable error state (standard list-page
  loading/error/empty/data pattern).

## Testing

**Backend (vitest, `apps/api`):**
- `/api/onboarding/status`: arn/`metaAdAccountId` combinations → correct
  `connected`/`adAccountSelected`/`canComplete`; RLS-scoped to the caller's org.
- Initiate endpoints return `{ authorizeUrl }` (not a redirect) and preserve
  `400 invalid_shop`.
- Callbacks: failure paths redirect to `/onboarding?<provider>=error&reason=…`; success
  paths still redirect to `?<provider>=connected`.

**Frontend (vitest + testing-library, harness from Plan 5):**
- Cards render their state from a mocked status; Finish disabled until `canComplete`.
- Connect calls the initiate fn and navigates (mock `window.location`).
- Bosta invalid-key → inline error; success → invalidates status.
- Meta ad-account: picker lists accounts, Save posts the id and invalidates status.
- `page.tsx`: `?connected` → success toast + URL cleaned; `?error&reason=conflict` →
  conflict message; `status==="active"` → redirect `/home`.

## Out of scope (YAGNI)

- Disconnect / redo flows (belong in post-onboarding settings, not the wizard).
- Team-member invites (a feature of the dead `(auth)/setup` page).
- Persisting the Meta ad-account **name** (status returns the id; picker supplies names
  in-session).
- The stale `apps/web/src/app/(auth)/setup/page.tsx` is **deleted** — `/onboarding`
  supersedes it.

## Security / multi-tenancy

- Initiate endpoints stay behind `requireRole("settings","rw")`; the status endpoint is
  `requireRole("settings","r")`. All reads are RLS-scoped to the caller's org.
- The client never sets `custom:org_id`/`custom:role`; org identity comes from the signed
  OAuth `state` and the bearer claims — unchanged from Plan 4.
- No secrets in the client: the wizard only ever sees connection booleans, the shop
  domain, ad-account ids/names, and (transiently) the Bosta key it submits.
