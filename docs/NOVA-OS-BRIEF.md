# Nova OS — Product Brief

*A non-technical overview for investors, partners, and new team members.*

---

## 1. In one sentence

**Nova OS is the operating system for e-commerce brands** — a single dashboard that pulls together a brand's store, its shipping courier, and its advertising into one place, so the owner can finally see orders, inventory, deliveries, and **true profit** without stitching five browser tabs and a spreadsheet together.

Our first customer is **Azalee**, an Egyptian fashion brand. Nova OS is built as a **multi-tenant SaaS platform** — one product that serves many brands at once, each with their own private, isolated data.

---

## 2. The problem

A modern Egyptian (and broadly, emerging-market) e-commerce brand runs its business across at least three disconnected systems:

| System | What it does | Where the owner checks it |
|---|---|---|
| **Shopify** | The online store — products, orders, customers | Shopify admin |
| **Bosta** | The local courier — pickups, deliveries, returns | Bosta dashboard |
| **Meta Ads** | Facebook & Instagram advertising | Meta Ads Manager |

None of these three talk to each other. The result is a set of very expensive blind spots:

- **No single source of truth.** An order lives in Shopify, its delivery lives in Bosta, and the ad that sold it lives in Meta. Connecting them is manual.
- **Profit is a mystery.** Revenue is easy to see; *real* profit is not. It requires subtracting product cost, **shipping both ways on returns**, ad spend, salaries, and operating expenses — math no off-the-shelf tool does for this market.
- **Cash-on-Delivery (COD) chaos.** In Egypt, most orders are paid in cash on delivery. Money is collected by the courier days after the sale, and reconciling "what we're owed vs. what we've actually been paid" is painful and error-prone.
- **Returns quietly destroy margins.** When a package is refused at the door (very common with COD), the brand pays shipping *both directions*, plus cleaning and repackaging — and most tools never account for this.
- **Operational fires go unseen.** An order marked "fulfilled" in Shopify that never got a courier pickup is a lost sale nobody noticed until the customer complained.

The brand owner ends up being the human integration layer — copying numbers between tabs, guessing at profitability, and reacting late.

---

## 3. The solution

Nova OS becomes that missing integration layer. It **continuously pulls data from Shopify, Bosta, and Meta into one database**, connects the records to each other, and presents them as a clean, fast dashboard that answers the questions an operator actually asks:

- Which orders shipped, which are stuck, which were returned?
- How much stock do we have, and what did each unit really cost us?
- What is our **actual profit** this week — after ads, shipping, returns, and payroll?
- How much COD cash is still outstanding with the courier?
- Which products and which ad campaigns are actually making money?

Everything updates automatically. Orders arrive from Shopify the moment they're placed; deliveries and ad numbers refresh on a schedule. The owner opens one screen instead of five.

---

## 4. The product, area by area

Nova OS is organized into a left-hand navigation grouped into three sections — **Main** (day-to-day operations), **Insights** (analysis & money), and **System** (setup). This mirrors how a brand actually thinks about its work: *run the business, understand the business, configure the business.*

### 🏠 Home
A landing overview with the headline numbers — the pulse of the business at a glance.

### Main — running the business day to day

- **Orders** — Every order in one searchable, filterable list. A standout feature is the **"flagged" view**: orders that Shopify says are fulfilled but that have **no courier shipment attached** — i.e. sales silently at risk. Each order opens to a full detail view with its items, shipments, and refunds side by side.
- **Inventory** — Products and their variants, stock levels, and — critically — **cost inputs** (what each unit cost in product, shipping, and packaging). These costs are what make the profit math real rather than guessed.
- **Shipping** — All courier shipments from Bosta, with live tracking status and the built-in **Bosta rate table** (delivery price by zone). Operators can generate shipping labels (AWBs) and book courier pickups directly from Nova OS.
- **Order Ops** — The operational cockpit for pushing orders through fulfillment and catching problems early.
- **Customers** — A customer view **derived automatically** from order history (total spent, number of orders, first/last purchase), with automatic tags like **VIP**, **Repeat**, **New**, and **High Value**. No manual CRM data entry required.
- **Returns** — Refunds and returns in one place, including courier-side returns, exchanges, and cancellations — the events that quietly eat margin.

### Insights — understanding the business

- **Analytics** — Live dashboards computed straight from the orders: revenue over time, order volume, fulfillment and payment breakdowns, top products, and (once Meta is connected) advertising performance.
- **Product Analysis** — Per-product **true profitability**. For each product it accounts for units sold, current price, latest cost, deliveries, and **return-to-origin** shipments — so a product that *looks* profitable but gets returned constantly is exposed as the margin-killer it really is.
- **Finance** — The heart of the platform: a full **Profit & Loss (P&L) statement** built for this market. It brings together revenue, discounts, refunds, cost of goods, **two-way shipping costs on returns**, ad spend, expenses, and payroll into one honest net-profit figure. It also includes:
  - **COD tracking** — expected vs. collected vs. outstanding cash, the single most important reconciliation for a COD-heavy business.
  - **Expenses** and **Salaries** — operating costs and payroll, which flow automatically into the P&L (marking an employee "paid" also records the expense).

### System — configuring the business

- **Settings** — Organization details, team members and their roles, connected integrations (Shopify / Bosta / Meta), and a log of automatic data syncs so operators can confirm everything is up to date.

---

## 5. How the platform stays trustworthy: roles & access

Not everyone in a brand should see everything. Nova OS ships with four built-in roles, each seeing only what they need:

| Role | What they can do |
|---|---|
| **Owner** | Full access — operations, insights, finance, and settings. Lands on Analytics. |
| **Operations** | Orders, inventory, shipping, returns — the fulfillment team. **No access to finance.** |
| **Finance** | Full financial view — P&L, expenses, salaries, COD. Lands on Finance. |
| **Viewer** | Read-only across the business — for stakeholders who watch but don't touch. |

Access is enforced **on the server** — the true security boundary — not just hidden in the interface. A finance user simply cannot pull operational data they aren't entitled to, and vice versa.

---

## 6. Built as a true multi-tenant SaaS

This is the part that makes Nova OS a **scalable software business** rather than a one-off internal tool.

**"Multi-tenant"** means a single running copy of the software serves *many independent brands at once*, while keeping each brand's data completely separate and private. Think of an apartment building: one building, one set of shared plumbing and elevators, but every apartment is locked and private to its own tenant.

In Nova OS:

- **Each brand is an "organization" (a tenant).** All of a brand's orders, inventory, finances, and team live under its organization.
- **Isolation is enforced at the deepest level — the database itself.** Every request is automatically stamped with "which organization is asking," and the database physically refuses to return any other brand's rows. Even if a piece of code forgot to filter by brand, the data stays walled off. This is a **first-class safety guarantee**, not an afterthought.
- **Each brand's sensitive keys are vaulted separately.** A brand's Shopify, Bosta, and Meta credentials are stored in a dedicated secrets vault — never in plain code or the shared database — and fetched only at the moment they're needed, per brand.
- **The automated sync respects tenancy.** The background job that pulls fresh courier and ad data loops through every active brand *individually*, using that brand's own keys — and one brand's failure never affects another's.

**Why this matters commercially:** onboarding the second, tenth, or hundredth brand costs almost nothing in new infrastructure. The same platform serves all of them, each safely isolated, each paying for access. That is the economic engine of a SaaS business.

---

## 7. What runs under the hood (the modules)

Without going technical, Nova OS is composed of a few cooperating pieces, each with a clear job:

- **The Dashboard** — the web application the user sees and clicks (the whole experience described in Section 4).
- **The API** — the engine behind the dashboard. Every screen asks it a question ("show me this week's orders," "compute the P&L") and it answers from the shared database, always scoped to the right brand.
- **The Webhook Receiver** — a fast, always-on listener that catches events from Shopify the instant they happen (a new order, a payment, a fulfillment) so the dashboard reflects reality in near-real-time.
- **The Sync Worker** — a scheduled background robot that, on a timer, refreshes courier deliveries and advertising numbers, and each night rolls up the day's figures for fast historical charts.
- **The Integrations layer** — the adapters that speak each external system's language (Shopify, Bosta, Meta) and translate their data into Nova OS's common format.
- **The Shared Core** — the business rules every part relies on: the courier rate tables, the profit formulas, the role-permission map, and the validation that keeps bad data out.

These pieces are deployed on cloud infrastructure hosted in the **Middle East region** — close to Egyptian users for speed — and the whole cloud setup is itself defined in code, so new environments can be reproduced reliably.

---

## 8. Where the defensible value is

Anyone can list orders. Nova OS's edge is in the **hard, market-specific math and connective tissue** that generic tools skip:

1. **True unit economics.** Real profit that accounts for two-way return shipping, cleaning, and repackaging — the costs that quietly sink emerging-market e-commerce brands.
2. **COD reconciliation.** Purpose-built tracking of cash-on-delivery collection, the dominant payment method in the region and the biggest source of financial ambiguity.
3. **Cross-system stitching.** Automatically linking a Meta ad → a Shopify order → a Bosta delivery, so profitability can be traced end to end.
4. **Operational safety nets.** Surfacing the "fulfilled but never shipped" orders and return patterns that would otherwise be discovered too late.
5. **A market-native design.** Egyptian pounds, local courier zones, local buying behavior — built in from day one, not bolted on.

---

## 9. Status & where it's heading

- **Live and working:** the full dashboard, the API, real Shopify/Bosta/Meta integrations, the P&L and COD engines, and the multi-tenant data isolation that lets us safely add more brands.
- **Proven with a real brand:** Azalee is the first customer running on real data.
- **Next up:** turning on production-grade login (the secure sign-in system is already designed and provisioned), onboarding additional brands onto the same platform, and deepening the automated analytics.

The foundation is a genuine, isolated, multi-tenant SaaS — which means growth is a matter of **adding customers to a platform that's already built to hold them**, not rebuilding for each one.

---

*Prepared as a plain-language companion to the technical documentation. For the file-by-file engineering walkthrough, see `docs/CODEBASE-GUIDE.md`.*
