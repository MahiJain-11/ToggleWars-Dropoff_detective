# Project Limitations, Risks & External Dependencies

## 1. External Services Required

The full production architecture relies on the following external platforms (none of which can be provisioned purely inside local code without user accounts/keys):

| Service | Purpose | Required Credentials / Setup |
| :--- | :--- | :--- |
| **Supabase** | Managed PostgreSQL database & Admin Authentication | `SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, plus running SQL migrations and creating an admin user in Supabase Auth |
| **Flagsmith** | Feature flag management & A/B multivariate traffic splitting | Flagsmith account/project, `checkout_experience` multivariate flag (`checkout_a` 50% / `checkout_b` 50%), `FLAGSMITH_SERVER_KEY`, `VITE_FLAGSMITH_CLIENT_KEY` |
| **Vercel** *(Deployment)* | Frontend React/Vite static & SPA hosting | GitHub repo connection + `VITE_*` public env vars |
| **Render** *(Deployment)* | Backend Node.js/Express API hosting | GitHub repo connection + server `.env` secrets |

*Local Development Mitigation*: Until Flagsmith keys are configured, the backend's built-in **deterministic SHA-256 fallback engine** enables full local 50/50 A/B testing without crashing. However, live Supabase credentials (or a local PostgreSQL/Supabase CLI instance) are required for persistent database and Admin Auth features.

---

## 2. Technical Risks & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Flagsmith API Outage or Latency** | Checkout page blocked or inconsistent variant assignment | 2,000 ms timeout on Flagsmith Node SDK + automatic fallback to local deterministic SHA-256 hash using `experiments` table weights + DB sticky persistence |
| **Client-Server Variant Divergence** | React SDK shows Variant A while API logs Variant B | Backend `/api/experiments/assign` is the single source of truth; React `ExperimentContext` hydrates from the backend response and persists in PostgreSQL |
| **Duplicate Event Counting** | React StrictMode double-effects, fast clicks, or page reloads inflate conversion/funnel metrics | Deterministic `idempotency_key` on every event + `UNIQUE` constraint on `analytics_events.idempotency_key` |
| **Browser Ad-Blockers Blocking Analytics/Flagsmith** | Client-side calls to `api.flagsmith.com` blocked by privacy extensions | Primary Flagsmith calls and analytics ingestion run through our own backend (`/api/experiments/assign`, `/api/events`), avoiding third-party tracker domains on the client path |
| **Abandoned Checkout Detection Reliability** | Browsers (especially mobile Safari/iOS) do not always fire `beforeunload`; sudden power/network loss prevents `sendBeacon` | Combine `visibilitychange`/`pagehide` + `navigator.sendBeacon` with server-side stale-checkout reconciliation (marking `checkout_started` sessions older than 30 min without `checkout_completed` as abandoned during analytics query/sync) |
| **Client-Side Price Tampering** | User modifies cart prices in `localStorage` or DevTools | Backend ignores any client-submitted prices and recalculates `subtotal_cents`, `shipping_cents`, and `total_cents` strictly from PostgreSQL `products` |
| **Exposing Server Keys in Vite Bundle** | Any env var prefixed with `VITE_` is bundled into public JS | Strict separation: `SUPABASE_SERVICE_ROLE_KEY` and `FLAGSMITH_SERVER_KEY` reside exclusively in `server/.env` without `VITE_` prefix |
| **Free-Tier Hosting Cold Starts** | Render free tier sleeps after 15 min inactivity, causing 30–50s first-request delay | Implement graceful frontend loading states, retry/timeout messaging, and `/api/health` readiness indicator |

---

## 3. Intentional Scope Boundaries & Limitations

1. **Demo Payment Flow Only**: In accordance with Phase 11 security rules, no real payment gateway (Stripe/Razorpay) or credit card collection is implemented. Orders are recorded as confirmed demo orders (`is_demo_order = true`). Integrating real payments later requires PCI-compliant tokenization and separate approval.
2. **Guest-First Storefront**: Customers browse and check out as guests (identified by persistent `visitor_id` UUID) without mandatory customer registration, matching typical e-commerce A/B checkout funnels; only Administrators authenticate via Supabase Auth.
3. **Cross-Device Visitor Identity**: Without customer login, `visitor_id` is stored per-browser (`localStorage` + cookie). Clearing browser storage or switching devices treats the user as a new visitor, which is a standard industry limitation for anonymous web experimentation.
4. **Statistical Significance**: With low initial traffic during local testing/demos, observed conversion differences between Checkout A and Checkout B may reflect small-sample variance rather than true statistical significance. The Admin Dashboard will display sample sizes alongside conversion rates so results are interpreted honestly.
5. **Single-Region Shipping/Tax Model**: Demo checkout uses uniform flat/free shipping and zero/uniform tax rules across both Checkout A and Checkout B so pricing differences never confound the UX experiment.
