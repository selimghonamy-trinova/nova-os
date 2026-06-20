# Nova OS — Frontend Design Specification

**Date:** 2026-06-20
**Status:** Approved
**Depends on:** Plan 1 backend (complete)

---

## 1. Overview

Next.js 15 (App Router) frontend for Nova OS — a multi-tenant e-commerce operations dashboard. Dark + light mode, role-based routing, responsive (desktop/tablet/mobile). Connects to the existing API Lambda via TanStack Query.

### Tech Stack

- Next.js 15 (App Router) on Amplify Hosting
- shadcn/ui component primitives
- Tailwind CSS with CSS custom properties (dark + light mode via next-themes)
- TanStack Query for data fetching (30s refetchInterval on dashboards)
- TanStack Table for data tables (sort, filter, paginate)
- Recharts for charts (area, bar, line, donut, waterfall)
- nuqs for URL search param state
- AWS Amplify Auth (Cognito) for authentication
- PWA via vite-plugin-pwa (offline shell + push notifications)

---

## 2. Onboarding & Integration Setup

### Setup Wizard (first login)

When an Owner logs in for the first time (no integrations connected), they see a 3-step wizard instead of the dashboard.

**Step 1: Welcome + Org basics**
- Logo, org name (pre-filled from Cognito)
- "Let's connect your tools" message

**Step 2: Connect Integrations (cards layout)**

Three integration cards, each with status indicator:

**Shopify (required):**
- Owner enters `.myshopify.com` domain
- "Connect" → Shopify OAuth flow → returns with access token
- Green checkmark + shop name when connected
- Auto-registers webhooks on connection

**Bosta (optional):**
- Owner pastes Bosta API key
- "Verify" → tests with GET /deliveries/analytics
- Green checkmark + business name when verified
- On connection: fetches shipping zones/rates from Bosta API
- "Skip for now" link

**Meta Ads (optional):**
- "Connect Facebook" → Facebook OAuth flow
- Select ad account from dropdown
- Green checkmark + ad account name
- "Skip for now" link

Each card: icon, name, one-line description, status badge (not connected / connected / error), action button.

**Step 3: Invite Team**
- Email + role dropdown (Operations / Finance / Viewer)
- "Add another" for multiple invites
- "Skip — I'll do this later" link
- Sends Cognito invite emails

After setup → redirect to Owner's default page (Analytics dashboard).

---

## 3. Navigation Shell

### Sidebar (collapsible)

- Nova OS logo at top
- Navigation groups:
  - **Main:** Orders, Inventory, Shipping
  - **Insights:** Analytics, Finance
  - **System:** Settings
- Each item: icon + label (label hidden when collapsed)
- Active page highlighted with accent color
- Role-based: inaccessible items hidden (not grayed)
- Bottom: dark/light mode toggle, user avatar + role badge, logout

### Top Bar

- Page title (left)
- Quick stats strip (right, role-dependent): today's orders, revenue, pending shipments
- Notification bell (sync warnings, DLQ alerts) with red dot badge
- "Last synced: X min ago" with green/amber/red indicator

### Mobile (<768px)

- Bottom tab nav: Orders, Inventory, Shipping, Analytics, More (opens sheet with Finance, Settings)
- No sidebar on mobile

---

## 4. Analytics Dashboard (Owner landing)

### Date Range Picker (global, top-right)

Presets: Today, Yesterday, Last 7d, Last 30d, This Month, Custom (calendar)
Default: Last 7 days. All cards and charts respect this range.

### KPI Cards

**Row 1 (3 cards):**

| Card | Source | Display |
|------|--------|---------|
| Total Revenue | daily_metrics | EGP amount + % change vs previous period |
| Total Orders | daily_metrics | Count + % change |
| Net Profit | daily_metrics | EGP amount + % change |

**Row 2 (4 cards):**

| Card | Source | Display |
|------|--------|---------|
| Ad Spend | daily_metrics | EGP amount + % change |
| ROAS | daily_metrics | Ratio (e.g. 4.2x) + trend arrow |
| Total Marketing | daily_metrics + expenses | Ads + shoots + content + PR |
| Delivery Rate | daily_metrics | Percentage + trend arrow |

Each card: large number, label, trend indicator (green up / red down / gray flat), sparkline.

### Charts Row 1: Revenue & Orders

**Left (60%): Revenue + Ad Spend overlay**
- Area chart: Revenue (primary fill), Ad Spend (secondary line)
- X-axis: dates, Y-axis: EGP
- Hover tooltip: both values + net profit

**Right (40%): Orders breakdown**
- Bar chart: daily order count stacked by fulfillment status
- Hover shows count per status

### Charts Row 2: Ads + Shipping

**Left (50%): Meta Ads Performance**
- Line chart: ROAS over time
- Secondary Y-axis: CPC trend
- Below: top 3 campaigns mini table (spend, purchases, ROAS)
- "View all campaigns →" link

**Right (50%): Shipping Overview**
- Donut chart: shipment status breakdown (delivered/in transit/pending/returned)
- Center number: total shipments
- Below: COD collection bar (collected vs expected) with percentage
- "View shipments →" link

### Charts Row 3: Finance Summary

**Full width: P&L waterfall**
- Horizontal waterfall: Revenue → -COGS → -Packaging → -Shipping → -Marketing → -Operations → Net Profit
- Each bar shows EGP amount, color-coded (green revenue, red costs, blue net)
- "View full P&L →" link

### Real-time feel

TanStack Query 30s refetchInterval. Subtle fade on data update. "Last synced" in top bar.

---

## 5. Orders Page

### Filter Bar

- Search (order number, customer name, email, phone)
- Status dropdown (all / open / closed / cancelled)
- Financial status dropdown (all / paid / pending / refunded / partially_refunded)
- Fulfillment dropdown (all / unfulfilled / fulfilled / partially_fulfilled)
- Date range picker
- "Clear filters" button
- All filters sync to URL via nuqs

### Orders Table

| Column | Content |
|--------|---------|
| Order # | Clickable link to detail |
| Customer | Name + email (truncated) |
| Date | Relative format ("2h ago", "Yesterday") |
| Total | EGP amount |
| Payment | Badge: paid (green), pending (yellow), refunded (red) |
| Fulfillment | Badge: unfulfilled (gray), fulfilled (green), partial (yellow) |
| Shipping | Badge from Bosta status |

Sortable: Order #, Date, Total. Pagination: 25/page.

### Order Detail (`/orders/[id]`)

Two-column layout:

**Left (60%):**
- Order header: #number, date, status badges
- Line items table: thumbnail, title, SKU, qty, unit price, total
- Subtotal, discounts, shipping, total summary

**Right (40%):**
- Customer card: name, email, phone (click to copy)
- Shipping card: tracking # (copy), status timeline (vertical stepper: pending → picked_up → in_transit → delivered), COD amount, delivery date
- Refund card (if applicable): reason, amount, date

---

## 6. Inventory Page

### View Toggle: Grid (default) / Table

### Filter Bar

- Search (title, SKU)
- Status dropdown (active / draft / archived)
- Sort: title A-Z, created date, stock level

### Grid View

Product cards (4 cols desktop, 2 tablet, 1 mobile):
- Product image, title, variant count badge
- Stock level with color (green >10, yellow 1-10, red 0)
- Price range (min-max across variants)
- Click → detail page

### Table View

One row per variant: product title, variant, SKU, price, stock, cost.

### Product Detail (`/inventory/[id]`)

Top: title, status badge, vendor, product type.

**Variants table:** title, SKU, price, compare-at, stock, barcode. Each row expandable for cost inputs.

**Cost Input Section (Operations/Owner RW):**
- Per-variant form: unit cost, shipping cost, packaging cost, effective date
- "Add cost entry" for new row
- Cost history timeline per variant
- Total COGS per unit calculated

---

## 7. Shipping Page

### Filter Bar

- Search (tracking number, order number)
- Status tabs: All | Pending | In Transit | Delivered | Returned (with count badges)
- Sort: date, COD amount

### Shipments Table

| Column | Content |
|--------|---------|
| Tracking # | Click to copy |
| Order | Order # link |
| Status | Color-coded badge |
| COD | Amount + collected indicator |
| Shipped | Date |
| Delivered | Date or "—" |

### Actions (Operations/Owner only)

**Print AWB:** Dialog with multi-select of pending shipments → Generate → PDF download.
**Request Pickup:** Slide-over form: date, time slot, contact, address, package count.
**Track Pickup:** Dialog with pickup ID → shows status.

---

## 8. Analytics > Ads Page (`/analytics/ads`)

### KPI Cards (4)

| Card | Value |
|------|-------|
| Total Spend | EGP + % change |
| Total Purchases | Count + % change |
| Overall ROAS | Ratio + trend |
| Avg CPC | EGP + trend |

### Campaigns Table

| Column | Content |
|--------|---------|
| Campaign | Name + objective badge |
| Status | Active (green) / Paused (yellow) / Archived (gray) |
| Spend | EGP |
| Impressions | Formatted (10.2K) |
| Clicks | Count |
| CTR | Percentage |
| Purchases | Count |
| ROAS | Color-coded ratio (green >3x, yellow 1-3x, red <1x) |

Sortable. Row click → inline daily performance chart.

### Spend vs Revenue Chart (bottom)

Dual-axis line chart: daily ad spend vs purchase value.

---

## 9. Analytics > Products Page (`/analytics/products`)

### Product Performance Table

| Column | Content |
|--------|---------|
| Product | Title + thumbnail |
| Units Sold | Count |
| Revenue | EGP |
| COGS | EGP |
| Gross Margin | % color-coded |
| Return Rate | % |

Sortable. Top 5 get "best seller" badge.

---

## 10. Finance > P&L Page (`/finance`)

### Date Range + Period Comparison Toggle

### P&L Statement Card

```
Revenue
  Gross Sales                         EGP XX,XXX
  - Discounts                        (EGP X,XXX)
  - Returns & Refunds                (EGP X,XXX)
  = Net Revenue                       EGP XX,XXX

Cost of Goods
  Product Costs (COGS)               (EGP X,XXX)
  Packaging Materials                (EGP X,XXX)
  Shipping (Bosta)                   (EGP X,XXX)
  = Gross Profit                      EGP XX,XXX    (XX% margin)

Marketing & Advertising
  Meta Ad Spend (auto-synced)        (EGP X,XXX)
  Photo/Video Shoots                 (EGP X,XXX)
  Content Creation                   (EGP X,XXX)
  PR & Influencers                   (EGP X,XXX)
  = Total Marketing                  (EGP X,XXX)

Operating Expenses
  Salaries & Payroll                 (EGP X,XXX)
  Software Subscriptions             (EGP X,XXX)
  Other Expenses                     (EGP X,XXX)
  = Total Operating                  (EGP X,XXX)

  = Net Profit                        EGP XX,XXX    (XX% margin)
```

Each line clickable → daily breakdown. Comparison column: previous period + % change.
Export as CSV button.

### Net Profit Trend Chart (below)

Area chart: daily net profit. Zero line highlighted. Red fill for negative days, green for positive.

---

## 11. Finance > COD Reconciliation (`/finance/cod`)

### Summary Cards (3)

| Card | Value |
|------|-------|
| Total COD Expected | EGP sum |
| Total Collected | EGP sum |
| Outstanding | Difference (red if > 0) |

### Returns Summary Cards (3)

| Card | Value |
|------|-------|
| Total Returns | Count |
| Refund Amount | EGP total |
| Return Rate | % of orders |

Collection progress bar: collected (green) vs outstanding (red).

Outstanding shipments table: tracking #, order #, expected, collected, gap, status.
Returns table: order #, reason, amount, refund date.

---

## 12. Finance > Expenses (`/finance/expenses`)

### Expense Categories (enum)

`photo_shoot`, `content_creation`, `pr_influencer`, `subscription`, `packaging_bulk`, `salary`, `other`

### New DB Table: `expenses`

```
id, org_id, category (enum), description, amount, date,
is_recurring, recurring_interval (monthly/weekly/yearly/null),
created_at
```

### Add Expense (slide-over form)

- Category dropdown
- Description (free text)
- Amount (EGP)
- Date
- Recurring toggle → interval dropdown
- Save

### Expenses Table

| Column | Content |
|--------|---------|
| Date | Entry date |
| Category | Badge with icon |
| Description | Free text |
| Amount | EGP |
| Recurring | Badge: one-time / monthly / weekly / yearly |
| Actions | Edit / Delete |

Filter by category + date range. Grouped by month with collapsible sections. Monthly totals summary row.

Recurring expenses auto-generated by nightly sync-worker.

---

## 13. Finance > Salaries (`/finance/salaries`)

### Add Employee (slide-over form)

- Name
- Role/Title (free text)
- Base Salary (EGP/month)
- Pay day (1-28)
- Allowances (transport, phone — EGP)
- Commissions toggle → % of revenue or fixed per order
- Notes
- Active toggle

### Employees Table

| Column | Content |
|--------|---------|
| Name | Employee name |
| Role | Title |
| Base Salary | EGP/month |
| Allowances | EGP/month |
| Commission | % or fixed |
| Total (est.) | Computed |
| Status | Active / Inactive |
| Actions | Edit / Deactivate |

### Monthly Payroll Summary (above table)

- Total payroll this month: EGP
- Headcount: active employees
- Commission estimates from current month orders

Salary entries auto-generate monthly via nightly sync-worker.

---

## 14. Settings Pages

### Settings > Organization (`/settings`)

- Org name (editable inline), created date, status

### Settings > Integrations (`/settings/integrations`)

Three integration cards (same as onboarding) with:
- Status: Connected / Not connected / Error
- Details: shop domain, account name, last sync time
- Actions: Reconnect / Disconnect
- Sync indicator: "Last synced 3 min ago" green/amber/red

**Bosta expanded section (when connected):**

**Shipping Zones & Rates Card:**
- Table: Zone/City, Base Rate (EGP), COD Fee (EGP), Est. Delivery (days)
- Read-only, fetched from Bosta API
- "Last updated" + Refresh button

**Shipping Rules Card:**
- Pickup schedule, return policy days, COD settlement cycle
- Read-only

### Settings > User Management (`/settings/users`)

Users table: email, role dropdown (changes save immediately), joined date, remove button.
Invite form: email + role + "Send Invite".
Pending invites with resend/cancel.

---

## 15. Responsive Design

| Breakpoint | Layout |
|------------|--------|
| Desktop (>1280px) | Full sidebar + content, multi-column charts |
| Tablet (768-1280px) | Collapsed sidebar (icons only), 2-column grids |
| Mobile (<768px) | Bottom tab nav, single column, stacked cards |

Mobile tabs: Orders, Inventory, Shipping, Analytics, More (sheet → Finance, Settings).

---

## 16. Component Architecture

```
components/
├── ui/                          # shadcn/ui primitives
├── layout/
│   ├── sidebar.tsx
│   ├── topbar.tsx
│   ├── mobile-nav.tsx
│   ├── role-guard.tsx
│   └── theme-toggle.tsx
├── common/
│   ├── data-table.tsx           # TanStack Table wrapper
│   ├── date-range-picker.tsx
│   ├── kpi-card.tsx             # Metric + sparkline + trend
│   ├── status-badge.tsx
│   ├── empty-state.tsx
│   └── loading-skeleton.tsx
├── onboarding/
│   ├── setup-wizard.tsx
│   ├── shopify-connect.tsx
│   ├── bosta-connect.tsx
│   └── meta-connect.tsx
├── orders/
│   ├── orders-table.tsx
│   ├── order-detail.tsx
│   └── shipping-timeline.tsx
├── inventory/
│   ├── product-grid.tsx
│   ├── product-table.tsx
│   └── cost-input-form.tsx
├── shipping/
│   ├── shipments-table.tsx
│   ├── awb-print-dialog.tsx
│   └── pickup-form.tsx
├── analytics/
│   ├── dashboard-charts.tsx
│   ├── campaign-table.tsx
│   └── product-performance.tsx
├── finance/
│   ├── pnl-statement.tsx
│   ├── cod-reconciliation.tsx
│   ├── expense-form.tsx
│   ├── expense-table.tsx
│   ├── salary-table.tsx
│   └── salary-form.tsx
└── settings/
    ├── integration-card.tsx
    ├── bosta-rates.tsx
    ├── users-table.tsx
    └── invite-form.tsx
```

---

## 17. Data Fetching & Auth

### API Client

```typescript
// lib/api-client.ts
// Fetch wrapper: attaches Bearer token, handles 401 → refresh, 403 → redirect
```

### Auth

```typescript
// lib/auth.ts
// Cognito Amplify: login, logout, token refresh, getCurrentUser
```

### Hooks (one per domain)

`useOrders()`, `useProducts()`, `useMetrics()`, `useExpenses()`, `useSalaries()`, `useShipments()`, `useCampaigns()`

### URL State

All table filters persist to URL via nuqs (shareable, bookmarkable).

---

## 18. Theme System

- Tailwind CSS with CSS custom properties
- `next-themes` for dark/light persistence
- shadcn/ui tokens: `--background`, `--foreground`, `--primary`, `--muted`, etc.
- Brand accent: blue/indigo (configurable per org future)
- All components use semantic Tailwind classes — no hardcoded colors

---

## 19. Loading, Empty & Error States

Every page has three states:

1. **Loading** — skeleton shimmer matching page layout
2. **Empty** — illustrated empty state with action CTA
3. **Error** — inline error with retry button, toast for action failures

### Notifications

- Toast (bottom-right) for action results
- Bell in topbar for system alerts (sync failures, DLQ, staleness)
- Red dot badge on bell when unread

---

## 20. Role-Based Access

| Page | Owner | Operations | Finance | Viewer |
|------|-------|-----------|---------|--------|
| Orders (list + detail) | RW | RW | R | R |
| Inventory (products + stock) | RW | RW | — | R |
| Inventory (cost inputs) | RW | RW | R | — |
| Shipping (list + status) | RW | RW | R | R |
| Shipping (actions: AWB, pickup) | RW | RW | — | — |
| Analytics (all dashboards) | RW | — | R | R |
| Finance (P&L, COD, expenses, salaries) | RW | — | RW | R |
| Settings (org + integrations) | RW | — | — | — |
| Settings (user management) | RW | — | — | — |

Frontend: `RoleGuard` hides inaccessible nav items + redirects.
Backend: Hono middleware enforces (real enforcement).

### Role Landing Pages

- Owner → Analytics dashboard
- Operations → Orders
- Finance → P&L
- Viewer → Analytics dashboard

---

## 21. Backend Changes Required

### New DB table: `expenses`

```sql
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id),
  category TEXT NOT NULL, -- enum: photo_shoot, content_creation, pr_influencer, subscription, packaging_bulk, salary, other
  description VARCHAR(512) NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  date DATE NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurring_interval VARCHAR(20), -- monthly, weekly, yearly, null
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### New DB table: `employees`

```sql
CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id),
  name VARCHAR(255) NOT NULL,
  title VARCHAR(255),
  base_salary NUMERIC(12,2) NOT NULL,
  pay_day INTEGER NOT NULL DEFAULT 1,
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_type VARCHAR(20), -- percentage, fixed_per_order, null
  commission_value NUMERIC(12,4),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### New API routes

- `GET/POST/PATCH/DELETE /api/expenses` — CRUD for expenses
- `GET/POST/PATCH /api/salaries` — CRUD for employees
- `GET /api/bosta/shipping-rates` — proxy to Bosta zones/rates API
- `GET /api/finance/pnl` — updated to include expenses + salaries in computation

### Sync worker updates

- Nightly job: auto-create recurring expense entries
- Nightly job: auto-create monthly salary entries with commission calculation
- Daily metrics: include expenses + salaries in net profit computation
