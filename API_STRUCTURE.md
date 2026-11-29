# API Structure: REST Endpoints & Contracts

**Base URL**: `/api`  
**Content-Type**: `application/json`  
**Auth Header (Admin Routes Only)**: `Authorization: Bearer <supabase_access_token>`

---

## 1. Standard Response & Error Format

### Success Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid checkout payload.",
    "details": [
      { "field": "customer_email", "message": "Must be a valid email address" }
    ]
  }
}
```
*Note*: Production errors never expose stack traces, SQL queries, or internal environment secrets.

---

## 2. Public & Storefront Endpoints

### `GET /api/health`
Verifies Express server availability and non-sensitive connectivity status (DB & Flagsmith reachability).
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "connected",
    "flagsmith": "connected"
  }
}
```

### `GET /api/products`
Lists active products with optional filtering (`?category=...&featured=true&search=...`).
- **Response `200 OK`**: Array of products (`id`, `slug`, `name`, `short_description`, `category`, `price_cents`, `currency`, `image_url`, `rating`, `stock_quantity`, `is_featured`).

### `GET /api/products/:slugOrId`
Fetches full product details by UUID or slug.
- **Response `200 OK`**: Single product object including `description` and `gallery_urls`.
- **Response `404 Not Found`**: `{ "success": false, "error": { "code": "NOT_FOUND", "message": "Product not found" } }`.

---

## 3. Experiment & Flagsmith Endpoints

### `POST /api/experiments/assign`
Resolves and persists a sticky A/B variant for a visitor.
- **Request Body**:
```json
{
  "visitor_id": "550e8400-e29b-41d4-a716-446655440000",
  "experiment_key": "checkout_experience"
}
```
- **Server Behavior**:
  1. Validates `visitor_id` is a valid UUID.
  2. Checks `experiment_assignments` for existing assignment (`sticky`).
  3. If missing, queries Flagsmith Node SDK (`getIdentityFlags(visitor_id)`).
  4. If Flagsmith fails/times out, computes deterministic SHA-256 fallback based on `experiments` split weights (default 50/50).
  5. Persists assignment in PostgreSQL and updates `last_seen_at`.
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "experiment_key": "checkout_experience",
    "variant": "checkout_b",
    "assignment_source": "flagsmith",
    "is_new_assignment": true
  }
}
```

---

## 4. Event Tracking Endpoints

### `POST /api/events`
Ingests a single analytics event with idempotency deduplication.
- **Request Body**:
```json
{
  "idempotency_key": "checkout_started:8f14e45f-ceea-467a-9a12-1234567890ab",
  "event_name": "checkout_started",
  "visitor_id": "550e8400-e29b-41d4-a716-446655440000",
  "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "checkout_attempt_id": "8f14e45f-ceea-467a-9a12-1234567890ab",
  "experiment_key": "checkout_experience",
  "variant": "checkout_b",
  "product_id": null,
  "page_path": "/checkout",
  "metadata": { "cart_item_count": 2, "cart_value_cents": 499800 }
}
```
- **Validation**:
  - `event_name` must be one of the 9 permitted enum values.
  - `visitor_id` and `session_id` must be valid UUIDs.
  - Rejects `checkout_abandoned` if the same `checkout_attempt_id` already has a `checkout_completed` event.
- **Response `201 Created`** (or `200 OK` with `"deduplicated": true` if `idempotency_key` already exists).

### `POST /api/events/beacon`
Dedicated `navigator.sendBeacon` / `keepalive` endpoint accepting `text/plain` or `application/json` (browsers send `Blob`/`text/plain` reliably on tab unload) for `checkout_abandoned` events.

---

## 5. Checkout & Order Endpoints

### `POST /api/orders`
Validates customer details, recalculates authoritative prices from DB, creates order, and records `checkout_completed`.
- **Request Body**:
```json
{
  "checkout_attempt_id": "8f14e45f-ceea-467a-9a12-1234567890ab",
  "visitor_id": "550e8400-e29b-41d4-a716-446655440000",
  "session_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "variant": "checkout_b",
  "customer": {
    "full_name": "Aarav Sharma",
    "email": "aarav@example.com",
    "phone": "9876543210",
    "address": "42 MG Road, Indiranagar",
    "city": "Bengaluru",
    "state": "Karnataka",
    "pincode": "560038"
  },
  "items": [
    { "product_id": "uuid-1", "quantity": 2 }
  ]
}
```
- **Server-Side Validation Rules**:
  - `full_name`: 2–100 chars, trimmed.
  - `email`: RFC-compliant email format.
  - `phone`: 10–15 digits (supports standard 10-digit Indian/international formats).
  - `address`: 5–250 chars; `city` & `state`: 2–80 chars.
  - `pincode`: 6-digit numeric PIN (`^\d{6}$`).
  - `items`: Non-empty array, `quantity` integer `1..20`, every `product_id` must exist & be active.
  - Authoritative `variant` is cross-checked against `experiment_assignments` in DB.
- **Response `201 Created`**:
```json
{
  "success": true,
  "data": {
    "order_id": "uuid",
    "order_number": "ORD-20261129-A4F2",
    "variant": "checkout_b",
    "subtotal_cents": 499800,
    "shipping_cents": 0,
    "tax_cents": 0,
    "total_cents": 499800,
    "currency": "INR",
    "status": "confirmed",
    "is_demo_order": true,
    "created_at": "2026-11-29T10:15:00Z"
  }
}
```

---

## 6. Admin Analytics Endpoints (Protected)

All `/api/admin/*` endpoints require `requireAdmin` middleware:
- Missing/invalid JWT -> `401 Unauthorized`
- Valid JWT without `role === 'admin'` -> `403 Forbidden`

Common Query Parameters:
- `startDate` (ISO date, default 30 days ago)
- `endDate` (ISO date, default today)
- `includeDemo` (`true` | `false`, default `false` — ensures live data is clearly separated from demo seed data)

### `GET /api/admin/me`
Verifies current admin session and returns admin profile (`id`, `email`, `role`).

### `GET /api/admin/analytics/overview`
Returns top-level KPIs and A vs B comparison summary:
- `total_visitors`, `total_product_views`, `checkouts_started`, `checkouts_completed`, `checkouts_abandoned`, `overall_conversion_rate`, `total_orders`, `total_revenue_cents`
- `variants.checkout_a` and `variants.checkout_b`: `{ assigned_visitors, checkouts_started, checkouts_completed, checkouts_abandoned, conversion_rate, abandonment_rate, total_revenue_cents, avg_order_value_cents }`
- `data_scope`: `{ include_demo: false, live_events_count, demo_events_count }`

### `GET /api/admin/analytics/funnel`
Returns step-by-step funnel counts for both variants:
- `checkout_started` -> `personal_details_completed` -> `delivery_details_completed` -> `checkout_completed` (plus `checkout_abandoned`).

### `GET /api/admin/analytics/trends`
Returns daily time-series arrays (`date`, `visitors`, `checkout_a_completed`, `checkout_b_completed`, `checkout_a_abandoned`, `checkout_b_abandoned`) for Chart.js trend & comparison graphs.

### `GET /api/admin/orders`
Returns paginated list of orders (`?page=1&limit=20&variant=all&includeDemo=false`) for the Admin Data Table.

### `GET /api/admin/experiments`
Returns experiment configuration from PostgreSQL + live Flagsmith health/status check (without exposing API keys).
