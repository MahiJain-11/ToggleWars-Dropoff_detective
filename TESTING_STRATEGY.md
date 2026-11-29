# Testing & Quality Assurance Strategy

## 1. QA Philosophy & Reporting Discipline

- **Never assume correctness by inspection**: Every module must be verified by executing real tests in the terminal and inspecting real browser behavior.
- **No fabricated results**: Only report tests as passing after running them post-final-edit with zero skipped or relaxed assertions.
- **Evidence-based coverage**: Clearly state exact test scope, mocked vs. live dependencies, and any unresolved bugs or environment limitations.

---

## 2. Testing Pyramid & Tooling

| Layer | Tooling | Scope |
| :--- | :--- | :--- |
| **Unit Tests** | Vitest | Pure business logic: form validators, price/tax calculators, SHA-256 fallback allocator, conversion rate formulas, identity/idempotency key generators |
| **Component & Form Tests** | Vitest + React Testing Library (`@testing-library/react`, `user-event`) | Cart state controls, Checkout A validation & submission, Checkout B 3-step progression, back-button state preservation, blocking invalid step jumps, Admin empty/loading/error states |
| **API & DB Integration Tests** | Vitest + Supertest | Express endpoints (`/api/products`, `/api/experiments/assign`, `/api/events`, `/api/orders`, `/api/admin/*`), Flagsmith timeout fallback, idempotency deduplication, Supabase JWT & RBAC 401/403 enforcement, server-side total recalculation |
| **End-to-End & Visual Browser Tests** | Playwright (and/or built-in browser automation) | Full storefront -> cart -> Checkout A & Checkout B -> confirmation -> Admin Dashboard login & live Chart.js verification across mobile (`375x812`) and desktop (`1280x800`) viewports |
| **Regression Testing** | Full Vitest + Supertest + Playwright suite | Re-run after every major module completion or shared utility refactor |

---

## 3. Detailed Test Plan by Requirement

### 3.1 Unit Testing
- **Validation Rules (`validation.js` / `validators.js`)**: Valid/invalid names, emails, 10-digit phones, addresses, 6-digit PIN codes, boundary lengths, XSS/whitespace trimming.
- **Deterministic Fallback Allocator (`hashAllocator.js`)**:
  - Same `(experiment_key, visitor_id)` always produces identical variant across 1,000+ calls.
  - Across 10,000 synthetic UUIDs at 50/50 split, distribution falls within ~48%–52%.
  - Supports arbitrary configurable weights (e.g., 80/20, 100/0, 0/100).
- **Analytics Math**: Zero-denominator safety (`0 / 0 -> 0%`, never `NaN` or `Infinity`), abandonment exclusion when `checkout_completed` exists.

### 3.2 Checkout Workflow & Form Validation Tests
- **Checkout A (Single-Page)**:
  - Submitting empty form displays field-level accessible errors and blocks API call.
  - Entering valid details submits `POST /api/orders`, clears cart, and navigates to Order Confirmation.
- **Checkout B (Three-Step)**:
  - **Step 1 -> Step 2**: Clicking Next/Continue with invalid name/email/phone blocks progression and highlights errors.
  - **Step 2 -> Step 3**: Clicking Next/Continue with invalid address/city/state/PIN blocks progression.
  - **Back Navigation**: Going Step 2 -> Step 1 -> Step 2 or Step 3 -> Step 2 preserves all previously entered field values.
  - **Step 3 Order Review**: Displays accurate products, quantities, total price, and customer summary before final confirmation.

### 3.3 A/B Assignment & Flagsmith Integration Tests
- **Sticky Consistency**: Calling `POST /api/experiments/assign` multiple times with the same `visitor_id` returns the exact same variant, even if Flagsmith mock changes weights afterward.
- **Flagsmith Fallback**: Simulate Flagsmith SDK throwing an error or timing out (>2s); verify backend returns `200 OK` with `assignment_source: 'fallback_hash'` and persists the assignment in DB.
- **Equal Catalog/Pricing**: Verify both `checkout_a` and `checkout_b` render identical product prices and compute identical totals.

### 3.4 Event Tracking & Deduplication Tests
- Verify all 8 core events (`page_view`, `product_view`, `add_to_cart`, `checkout_started`, `personal_details_completed`, `delivery_details_completed`, `checkout_completed`, `checkout_abandoned`) plus `experiment_exposed` pass schema validation.
- Sending duplicate `idempotency_key` twice returns `deduplicated: true` and creates only **1** row in `analytics_events`.
- Sending `checkout_abandoned` after `checkout_completed` for the same `checkout_attempt_id` is ignored so completed checkouts are never double-counted as abandoned.

### 3.5 Admin Authentication & Dashboard Tests
- Unauthenticated `GET /api/admin/analytics/overview` -> `401 Unauthorized`.
- Authenticated non-admin (`role: 'customer'`) -> `403 Forbidden`.
- Authenticated admin (`role: 'admin'`) -> `200 OK` with live DB figures.
- UI tests verify loading skeletons, empty state when date filter has no events, and error alert on API failure.

### 3.6 Responsive, Console & Network Browser Verification
- Test all key pages at **Mobile (`375x812`)**, **Tablet (`768x1024`)**, and **Desktop (`1280x800`)**:
  - Verify zero horizontal overflow (`scrollWidth <= clientWidth`).
  - Verify buttons, navbar drawer, cart controls, stepper progress bar, and Chart.js canvases remain legible and clickable.
- Capture and assert **zero uncaught `console.error`**, **zero `pageerror`**, and **zero unexpected `4xx/5xx` network failures**.
- If automated browser tooling encounters an environment restriction, document the exact limitation and provide step-by-step manual verification instructions.
