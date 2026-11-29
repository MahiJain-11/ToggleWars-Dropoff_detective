# Project Architecture: Full-Stack E-Commerce A/B Testing Platform

## 1. High-Level System Architecture

The platform follows a **three-tier decoupled web architecture** augmented by **Flagsmith** for remote feature flag / multivariate experiment control and **Supabase** for PostgreSQL persistence and Admin Authentication.

```
+-----------------------------------------------------------------------+
|                        CLIENT (React + Vite SPA)                      |
|  - Storefront UI (Catalog, Product Detail, Cart)                      |
|  - Checkout A (Single-Page) & Checkout B (3-Step Wizard)              |
|  - Admin Dashboard (Supabase Auth Login + Chart.js Visualizations)    |
|  - Visitor/Session Manager (localStorage + cookie)                    |
|  - Flagsmith React SDK (Public Client Key + Backend Hydrated State)   |
|  - Analytics Tracker (fetch + navigator.sendBeacon for abandonment)   |
+-------------------+-------------------------------+-------------------+
                    | HTTPS REST (JSON)             | Auth JWT (Admin)
                    v                               v
+-----------------------------------------------------------------------+
|                    BACKEND (Node.js + Express API)                    |
|  - Security Layer: Helmet, CORS, Rate Limiter, Input Validation       |
|  - Auth Middleware: Verifies Supabase JWT & Admin Role                |
|  - Experiment Engine: Flagsmith Node SDK + Deterministic Hash Fallback|
|  - Order Service: Server-side price lookup, stock/total verification  |
|  - Event Ingestion: Schema validation + idempotency deduplication     |
|  - Analytics Service: SQL aggregations for funnels, KPIs & trends     |
+-------------------+-------------------------------+-------------------+
                    |                               |
     Server API Key |                               | Service Role / SQL
                    v                               v
+-----------------------------------+   +-------------------------------+
|          FLAGSMITH CLOUD          |   |      SUPABASE PLATFORM        |
|  - Flag: `checkout_experience`    |   |  - PostgreSQL Database:       |
|  - Variants: `checkout_a` (50%),  |   |    products, orders,          |
|              `checkout_b` (50%)   |   |    experiment_assignments,    |
|  - Environment Config & Overrides |   |    analytics_events, profiles |
+-----------------------------------+   |  - Supabase Auth (Admin JWT)  |
                                        +-------------------------------+
```

---

## 2. Component Communication Flow

### A. Visitor Initialization & Experiment Assignment Flow
1. **Visitor Identification**: On first visit, the frontend generates (or reads from `localStorage` + `visitor_id` cookie) a persistent UUID `visitor_id`, and creates a per-tab/session `session_id` in `sessionStorage` (renewed after 30 minutes of inactivity or new browser session).
2. **Sticky Assignment Request**: When the visitor enters the storefront (or initiates checkout), the frontend calls `POST /api/experiments/assign` with `{ visitor_id, session_id, experiment_key: "checkout_experience" }`.
3. **Backend Lookup-First Strategy**:
   - **Step 1 (Database Check)**: Backend queries `experiment_assignments` in Supabase PostgreSQL for `(visitor_id, experiment_key)`.
   - **Step 2 (Reuse Sticky Variant)**: If found, the backend immediately returns the stored variant (`checkout_a` or `checkout_b`), ensuring **100% consistency across visits** even if Flagsmith traffic weights are later adjusted or Flagsmith is temporarily unreachable.
   - **Step 3 (Flagsmith Evaluation)**: If not yet assigned, the backend calls `flagsmith-nodejs` (`getIdentityFlags(visitor_id)`) using the server-side `FLAGSMITH_SERVER_KEY`. It reads the multivariate value of `checkout_experience` (`checkout_a` or `checkout_b`) and fetches the current experiment configuration.
   - **Step 4 (Fallback Mechanism)**: If Flagsmith fails (timeout > 2000ms, network error, 5xx, or missing key), the backend automatically computes a deterministic split using `SHA-256(experiment_key + ":" + visitor_id) % 100` against the configurable `traffic_split` stored in the `experiments` table (default 50/50). It tags `assignment_source = 'fallback_hash'`.
   - **Step 5 (Persist Assignment)**: The backend inserts the assignment into `experiment_assignments` (`ON CONFLICT DO NOTHING` to handle concurrent requests safely) and returns `{ variant, assignment_source, flags }`.
4. **React SDK Hydration**: The frontend `ExperimentProvider` wraps `FlagsmithProvider` (configured with the public `VITE_FLAGSMITH_CLIENT_KEY` if available, plus backend-supplied `serverState` / fallback defaults). React components inspect the resolved variant (`checkout_a` vs `checkout_b`) cleanly without UI flicker.

### B. E-Commerce & Checkout Flow
1. **Browsing & Cart**: Frontend fetches live products from `GET /api/products`. Cart items store `{ product_id, quantity }` in `localStorage` and derive display prices from catalog data; **all authoritative prices and totals are recalculated on the server during checkout**.
2. **Checkout Routing**: Navigating to `/checkout` renders either `<CheckoutA />` (single-page) or `<CheckoutB />` (3-step wizard) based on the assigned variant. Both variants share:
   - Identical product data and order summary calculations.
   - Identical validation schemas (name, email, phone, address, city, state, PIN code).
   - Identical `POST /api/orders` submission endpoint.
3. **Order Placement**: `POST /api/orders` validates all customer fields server-side, fetches authoritative product prices from `products`, computes `subtotal`, `shipping`, and `total_amount`, writes `orders` + `order_items`, and records `checkout_completed` atomically (or within a coordinated server workflow with deduplication).

### C. Event Tracking & Abandonment Flow
1. **Client Tracker (`analyticsTracker.js`)**: Automatically attaches `visitor_id`, `session_id`, `experiment_key`, `variant`, `checkout_attempt_id` (generated when checkout starts), `page_path`, and a deterministic `idempotency_key` to every event.
2. **Funnel Events Tracked**:
   - `page_view` (storefront navigation)
   - `product_view` (product detail view, deduplicated per session + product)
   - `add_to_cart` (cart addition with product metadata)
   - `experiment_exposed` (when user enters checkout or views variant-controlled flow)
   - `checkout_started` (Checkout A or B mounted with non-empty cart)
   - `personal_details_completed` (Checkout B Step 1 -> Step 2, or Checkout A personal section completed/submitted)
   - `delivery_details_completed` (Checkout B Step 2 -> Step 3, or Checkout A delivery section completed/submitted)
   - `checkout_completed` (Order created successfully; linked to `order_id`)
   - `checkout_abandoned` (User leaves checkout route, closes tab via `visibilitychange`/`pagehide` + `navigator.sendBeacon`, or server detects stale uncompleted checkout)
3. **Deduplication**: Backend enforces unique constraints on `idempotency_key` in `analytics_events`, preventing double-counting from React StrictMode double-mounts, rapid double-clicks, or page refreshes.

### D. Admin Analytics Flow
1. Admin authenticates via Supabase Auth (`supabase.auth.signInWithPassword`) on `/admin/login`.
2. Frontend attaches the Supabase `access_token` (`Authorization: Bearer <jwt>`) to `/api/admin/*` requests.
3. Express `requireAdmin` middleware validates the JWT with Supabase and verifies `user_profiles.role === 'admin'` in PostgreSQL.
4. Backend runs parameterized SQL/RPC aggregations over `analytics_events`, `experiment_assignments`, and `orders` (filtered by date range and `include_demo` flag) and returns structured JSON for KPI cards, tables, and the 6 Chart.js graphs.

---

## 3. Proposed Project Folder Structure

```text
E-com/
├── PROJECT_ROADMAP.md
├── PROJECT_ARCHITECTURE.md
├── DATABASE_SCHEMA.md
├── API_STRUCTURE.md
├── TESTING_STRATEGY.md
├── PROJECT_LIMITATIONS.md
├── README.md                          # (Phase 12)
├── .gitignore
│
├── client/                            # React + Vite Frontend
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles/
│       │   ├── tokens.css             # Unified colors, typography, spacing, radii
│       │   ├── global.css             # Reset, base utilities, focus styles
│       │   └── components.css         # Shared buttons, cards, inputs, badges
│       ├── config/
│       │   ├── env.js                 # Safe Vite env readers (public keys only)
│       │   └── supabaseClient.js      # Public anon client for Admin Auth
│       ├── context/
│       │   ├── CartContext.jsx
│       │   ├── ExperimentContext.jsx  # Flagsmith + backend sticky assignment
│       │   └── AuthContext.jsx        # Admin session state
│       ├── services/
│       │   ├── apiClient.js           # Fetch wrapper + error normalization
│       │   ├── analyticsService.js    # Event tracking, idempotency, sendBeacon
│       │   ├── experimentService.js
│       │   ├── orderService.js
│       │   └── adminService.js
│       ├── utils/
│       │   ├── validation.js          # Shared checkout form validation rules
│       │   ├── identity.js            # visitor_id, session_id, checkout_attempt_id
│       │   └── formatters.js          # Currency, date, percentage formatters
│       ├── components/
│       │   ├── layout/                # Navbar, Footer, Container, ProtectedRoute
│       │   ├── storefront/            # ProductCard, ProductGrid, CartDrawer, Hero
│       │   ├── checkout/              # OrderSummary, CheckoutFormFields, ConfirmationCard
│       │   └── admin/                 # KpiCard, DateRangeFilter, ChartCard, Charts/*
│       ├── pages/
│       │   ├── HomePage.jsx
│       │   ├── ProductsPage.jsx
│       │   ├── ProductDetailPage.jsx
│       │   ├── CartPage.jsx
│       │   ├── CheckoutPage.jsx       # Switches CheckoutA vs CheckoutB by variant
│       │   ├── CheckoutA.jsx          # Single-page checkout
│       │   ├── CheckoutB.jsx          # 3-step checkout wizard
│       │   ├── OrderSuccessPage.jsx
│       │   ├── AdminLoginPage.jsx
│       │   └── AdminDashboardPage.jsx
│       └── tests/                     # Vitest + React Testing Library
│
├── server/                            # Node.js + Express Backend
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js                     # Express app assembly (testable with Supertest)
│   │   ├── server.js                  # HTTP server entry point
│   │   ├── config/
│   │   │   ├── env.js                 # Validated server env vars
│   │   │   ├── supabaseAdmin.js       # Service-role Supabase client (backend only)
│   │   │   └── flagsmithClient.js     # Flagsmith Node SDK + timeout wrapper
│   │   ├── middleware/
│   │   │   ├── requireAdmin.js        # JWT verification + admin role check
│   │   │   ├── validateRequest.js     # Schema validation middleware
│   │   │   ├── rateLimiter.js
│   │   │   └── errorHandler.js        # Safe, non-leaking error responses
│   │   ├── routes/
│   │   │   ├── healthRoutes.js
│   │   │   ├── productRoutes.js
│   │   │   ├── experimentRoutes.js
│   │   │   ├── eventRoutes.js
│   │   │   ├── orderRoutes.js
│   │   │   └── adminRoutes.js
│   │   ├── controllers/
│   │   ├── services/
│   │   │   ├── experimentService.js   # Sticky DB lookup + Flagsmith + SHA-256 fallback
│   │   │   ├── eventService.js        # Deduplication + stale checkout reconciliation
│   │   │   ├── orderService.js        # Server-side pricing + order persistence
│   │   │   └── analyticsService.js    # Funnel, conversion & trend aggregations
│   │   ├── utils/
│   │   │   ├── hashAllocator.js       # Deterministic 50/50 hash fallback
│   │   │   └── validators.js          # Shared server-side customer/event validators
│   │   └── tests/                     # Vitest + Supertest API & integration tests
│   └── supabase/
│       ├── migrations/
│       │   └── 001_initial_schema.sql
│       └── seed/
│           ├── 001_products_seed.sql
│           └── 002_demo_analytics_seed.sql  # Optional, clearly tagged is_demo_data=true
│
└── e2e/                               # Playwright End-to-End Tests
    ├── playwright.config.js
    └── tests/
        ├── storefront.spec.js
        ├── checkout-ab.spec.js
        └── admin-dashboard.spec.js
```

---

## 4. Flagsmith Configuration & Security Boundaries

| Key / Credential | Location | Purpose | Exposure |
| :--- | :--- | :--- | :--- |
| `FLAGSMITH_SERVER_KEY` | `server/.env` | `flagsmith-nodejs` identity evaluation & server-side config | **Server-only (NEVER in client)** |
| `FLAGSMITH_API_URL` | `server/.env` | Flagsmith Edge API endpoint (default `https://edge.api.flagsmith.com/api/v1/`) | Server config |
| `VITE_FLAGSMITH_CLIENT_KEY` | `client/.env` | Public client-side environment key for `flagsmith/react` UI flags | Public browser-safe key |
| `SUPABASE_URL` | `server/.env` & `client/.env` | Supabase project URL | Public |
| `VITE_SUPABASE_ANON_KEY` | `client/.env` | Public anon key for Admin Supabase Auth login | Public (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env` | Privileged DB writes & analytics queries | **Server-only (NEVER in client)** |

### Flagsmith Experiment Setup (`checkout_experience`)
- **Feature Name**: `checkout_experience`
- **Type**: Multivariate Feature Flag
- **Default Value (Control / Off)**: `checkout_a`
- **Multivariate Weights**:
  - Variation 1: `checkout_a` — **50%** weight
  - Variation 2: `checkout_b` — **50%** weight
- **Configurability**: Changing weights in the Flagsmith dashboard (e.g., 50/50 to 20/80 or 0/100) dynamically changes allocation for **new** visitors without redeploying code, while existing visitors retain their DB-persisted assignment (`experiment_assignments`) to keep experiment cohorts clean and uncontaminated.

---

## 5. Key Architectural Decisions & Rationale

1. **Backend-Authoritative Assignment + PostgreSQL Persistence**: Relying solely on client-side Flagsmith evaluation risks cohort drift if weights change mid-experiment or ad-blockers block Flagsmith's domain. Persisting the initial assignment in `experiment_assignments` guarantees cross-session consistency and protects against ad-blocker interference.
2. **Server-Side Price & Total Calculation**: Checkout forms only send `[{ product_id, quantity }]` and customer shipping info. The Express backend queries authoritative prices from `products`, preventing client-side price tampering.
3. **Clear Denominator Definitions**: Conversion rates are explicitly computed on the backend so Admin Dashboard metrics are consistent and auditable.
4. **Live vs. Demo Data Isolation**: Every analytics/order record carries `is_demo_data BOOLEAN DEFAULT false`. Live storefront usage writes `false`; optional seeded historical samples write `true`, and the Admin Dashboard defaults to **Live Data** with an explicit toggle/badge if demo seed data is inspected.
