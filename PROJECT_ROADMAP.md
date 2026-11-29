# Project Roadmap: Full-Stack E-Commerce A/B Testing & Analytics Platform

## 1. Executive Summary & Project Goals

This project is a full-stack e-commerce web application engineered around a production-style **A/B Experimentation & Conversion Analytics Platform**. Its primary goal is to scientifically compare two distinct checkout user experiences—**Checkout A (Traditional Single-Page Checkout)** and **Checkout B (Guided Three-Step Checkout)**—using **Flagsmith** for feature flag management and traffic allocation, **Supabase PostgreSQL** for transactional and analytics persistence, and **Chart.js** for real-time administrative reporting.

### Core Objectives
1. Deliver a realistic, responsive, modern storefront with full shopping workflows (browse, product detail, cart management, buy-now, checkout, order confirmation).
2. Implement two functionally equivalent, validation-enforced checkout experiences sharing identical catalog, cart, and pricing logic.
3. Integrate **Flagsmith** (server + React SDKs) with sticky database-backed assignment persistence and deterministic local fallback.
4. Capture deduplicated funnel and abandonment events across every stage of the customer journey.
5. Provide an authenticated **Admin Dashboard** visualizing live database-backed experiment performance, funnel drop-off, visitor trends, and revenue metrics.
6. Verify correctness via automated unit, integration, API, and end-to-end browser tests, alongside strict security and documentation practices.

---

## 2. Requirements Analysis & Feature Breakdown

| Domain | Core Features | Dependencies |
| :--- | :--- | :--- |
| **Storefront (Phase 3)** | Homepage, responsive navbar, product catalog grid, product detail page, realistic demo products, cart drawer/page, quantity controls, Add to Cart, Buy Now, order summary | Product API, local/session cart state, Visitor ID initialization |
| **Checkout A (Phase 4)** | Single-page checkout form (full name, email, phone, address, city, state, PIN code), inline & submit validation, order summary, Place Order, confirmation page | Cart state, Experiment Assignment (`checkout_a`), Order API, Event Tracker |
| **Checkout B (Phase 5)** | 3-step wizard (Step 1: Personal Details, Step 2: Delivery Details, Step 3: Order Review), progress indicator, Next/Back/Continue buttons, per-step validation, state preservation across steps, confirmation page | Cart state, Experiment Assignment (`checkout_b`), Order API, Step-level Event Tracker |
| **A/B Testing & Flagsmith (Phase 6)** | Flagsmith multivariate flag (`checkout_experience`), configurable 50/50 split, sticky visitor assignment across sessions, DB persistence (`experiment_assignments`), deterministic fallback when Flagsmith unavailable, event deduplication, abandonment tracking | Flagsmith environment, Visitor & Session IDs, Supabase PostgreSQL, Event API |
| **Admin Dashboard (Phase 7)** | Supabase Auth login, role-based admin guard, KPI cards (visitors, views, started, completed, abandoned, conversion rate, orders, revenue), Checkout A vs B comparison table, date range filter, live vs demo data badge/toggle, loading/empty/error states | Supabase Auth JWT, Admin Analytics APIs, Role check (`admin`) |
| **Analytics & Charts (Phase 8)** | Chart.js visualizations: A/B conversion comparison, visitor distribution, conversion funnel, checkout completion, checkout abandonment, daily visitor trends | PostgreSQL aggregation queries, live event & order tables |
| **UI/UX Design System (Phase 9)** | Unified design tokens (typography, palette, spacing, radii, shadows), mobile-first responsive layout, accessible labels/ARIA, smooth micro-interactions | Global CSS3 token system & reusable UI components |
| **Testing & QA (Phase 10)** | Unit tests (Vitest), component/form tests (React Testing Library), API/DB integration tests (Supertest), E2E browser tests (Playwright / browser automation), responsive & console/network checks | Test runner setup, test DB/mocked Flagsmith & real integration suites |
| **Security & Hardening (Phase 11)** | Server-side input & price recalculation, Helmet/CORS/rate limiting, Supabase RLS + JWT role verification, secret isolation (`.env`), safe error handling, demo payment flow only | Express middleware, Supabase Auth & RLS policies |
| **Deployment & Docs (Phase 12)** | Clean repo structure, `README.md`, `.env.example`, DB migration/seed docs, API docs, Vercel + Render deployment guides | Finalized codebase & verified environment configs |

---

## 3. Recommended Technology Stack

| Layer | Technology | Justification |
| :--- | :--- | :--- |
| **Frontend Core** | React.js + Vite (JavaScript ES2022+) | Fast HMR, lightweight bundle, explicit requirement; JS with structured JSDoc avoids unnecessary build overhead while keeping code clean. |
| **Routing & UI** | React Router (`react-router-dom`), Vanilla CSS3 + CSS Modules / Design Tokens | Full control over unified design system without heavy CSS frameworks. |
| **Charts** | `chart.js` + `react-chartjs-2` | Directly required for conversion, funnel, distribution, completion, abandonment, and trend charts. |
| **Feature Flags (Client)** | `flagsmith` / `flagsmith/react` | Official React SDK using **public client-side key only**; hydrated with backend assignment and protected by fallback defaults. |
| **Backend** | Node.js + Express.js (REST API) | Lightweight, modular API layer for server-side validation, order totals, analytics aggregation, and protected Flagsmith/Supabase calls. |
| **Feature Flags (Server)** | `flagsmith-nodejs` | Official Node SDK using server-side key in `.env` for authoritative assignment evaluation and configuration sync. |
| **Database & Auth** | PostgreSQL via Supabase (`@supabase/supabase-js`) | Managed PostgreSQL + built-in Supabase Auth for Admin RBAC + Row Level Security (RLS). |
| **Testing** | Vitest, React Testing Library, Supertest, Playwright | Covers unit, component, HTTP integration, and real browser E2E workflows cleanly. |
| **Hosting & Tooling** | Git, GitHub, Postman, Vercel (Frontend), Render (Backend) | Clean separation of static/SPA frontend and stateful Express API server. |

---

## 4. Development Phases, Module Order & Complexity Estimates

Work will proceed strictly **module by module**, verifying each milestone before advancing to the next.

| Order | Phase / Module | Key Tasks | Complexity | Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Phase 1: Planning & Architecture** *(Current)* | Produce 6 architecture/design docs, obtain user approval | Low | None |
| **2** | **Module 1: Workspace, Env & DB Setup** | Initialize `client/` and `server/`, `.env.example`, Supabase SQL schema, RLS policies, realistic demo product seed | Medium | Approval + Supabase project |
| **3** | **Module 2: Backend Core & Storefront APIs** | Express app setup, security middleware (`helmet`, `cors`, rate-limit), `/api/health`, `/api/products`, `/api/orders` (server-side price calculation) | Medium | Module 1 |
| **4** | **Module 3: Design System & Storefront UI** | CSS3 design tokens, navbar, footer, homepage, product grid, product detail page, cart context + drawer/page, quantity controls, Buy Now | Medium | Module 2 |
| **5** | **Module 4: Flagsmith & Experiment Engine** | `flagsmith-nodejs` wrapper + deterministic SHA-256 fallback, `/api/experiments/assign`, sticky DB assignment, React `ExperimentProvider` + `flagsmith/react` | High | Modules 1, 2, 3 |
| **6** | **Module 5: Checkout A (Single-Page)** | Single-page form, shared validation rules, order summary, submission to `/api/orders`, confirmation page | Medium | Modules 3, 4 |
| **7** | **Module 6: Checkout B (Three-Step)** | 3-step stepper UI, step state persistence, step-by-step validation, Next/Back/Continue navigation, order review, confirmation page | High | Modules 3, 4, 5 (shares validation & order summary) |
| **8** | **Module 7: Event Tracking & Funnel Pipeline** | `POST /api/events` & `POST /api/events/batch`, idempotency deduplication, `sendBeacon` abandonment capture, stale-checkout reconciliation, track all 8+ events | High | Modules 4, 5, 6 |
| **9** | **Module 8: Admin Auth & Dashboard APIs** | Supabase Auth integration, admin role verification middleware, `/api/admin/analytics/*` SQL aggregations (KPIs, funnel, daily trends, A vs B, orders) | High | Modules 1, 7 |
| **10** | **Module 9: Admin UI & Chart.js Visualizations** | Admin login page, protected route, KPI cards, date filters, live vs demo toggle, 6 Chart.js graphs, orders/experiments table, loading/empty/error states | High | Module 8 |
| **11** | **Module 10: Comprehensive Testing & QA** | Unit tests, RTL form/UI tests, Supertest API & DB tests, Flagsmith fallback tests, Playwright E2E + responsive + console/network inspection | High | Modules 1–9 |
| **12** | **Module 11: Security Audit & Deployment Docs** | Final secret scan, RLS verification, Postman collection/API docs, `README.md`, Vercel & Render deployment guide | Medium | Module 10 |

---

## 5. Automation vs. Manual Verification Matrix

| Verification Activity | Automation Tool / Method | Requires Manual Verification? | Details |
| :--- | :--- | :--- | :--- |
| **Validation, Pricing & Hash Fallback Logic** | Vitest unit tests | No | Automated assertions for email/phone/PIN validation, cart totals, and SHA-256 50/50 split. |
| **React Forms & Checkout Stepper** | Vitest + React Testing Library | Light visual check | Automated tests verify invalid progression is blocked, back-button preserves inputs, and error messages render. |
| **REST APIs, Auth Guard & Event Dedup** | Supertest + Vitest | No | Automated HTTP tests for status codes, 401/403 admin guards, duplicate `idempotency_key` handling, and server-side total recalculation. |
| **Full Checkout A & B E2E Journeys** | Playwright / Browser Subagent | **Yes (Visual & UX)** | Automated E2E scripts click through catalog -> cart -> Checkout A/B -> confirmation; human/visual inspection verifies polish and spacing. |
| **Responsive Layout (Mobile / Tablet / Desktop)** | Playwright viewport checks | **Yes** | Automated layout/overflow checks across `375px`, `768px`, `1280px` + manual visual review. |
| **Flagsmith Live Dashboard Toggle & Weight Change** | Flagsmith API/SDK mock in CI; manual in Flagsmith UI | **Yes** | Changing split (e.g., 50/50 -> 80/20 or pausing) in Flagsmith Cloud UI requires manual verification against a live Flagsmith project. |
| **Supabase Auth & RLS Isolation** | Integration tests + SQL verification | **Yes (Initial Setup)** | Creating the initial Admin user in Supabase Auth and setting env credentials requires manual setup. |
| **Abandonment on Tab Close / Network Drop** | Partial Playwright `page.close()` / `visibilitychange` | **Yes** | Browser `sendBeacon` delivery on sudden tab close behaves differently across browsers/OS and needs manual spot-checking. |
| **Vercel / Render Production Deployment** | Build checks (`vite build`) | **Yes** | Connecting GitHub repos, setting live secrets, and smoke-testing production URLs. |

---

## 6. Milestone Gate Criteria

No phase advances until:
1. Code is modular, lint-clean, and free of hardcoded analytics or secrets.
2. Relevant automated tests are executed in the terminal and pass without skipped assertions.
3. UI flows and network/console logs are verified for the completed module.
4. Planning/progress checklist is updated accurately.
