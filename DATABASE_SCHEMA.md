# Database Schema: Supabase PostgreSQL

## 1. Design Principles

1. **Relational Integrity**: Foreign keys link orders, order items, products, experiment assignments, and analytics events cleanly.
2. **Idempotent Analytics**: Unique constraints on `idempotency_key` prevent duplicate event inflation from retries, refreshes, or double clicks.
3. **Sticky Experimentation**: Unique `(experiment_key, visitor_id)` ensures a visitor always experiences the same variant across sessions.
4. **Live vs. Demo Separation**: `is_demo_data` distinguishes live collected user traffic from optional seeded demonstration analytics.
5. **Security via RLS**: Row Level Security (RLS) is enabled on all tables. Public `anon` clients can only read active products; all order writes, event ingestion, experiment assignments, and analytics reads go through the authenticated Express backend (using `SUPABASE_SERVICE_ROLE_KEY`) or authenticated admin policies.
6. **Data Minimization**: No payment card numbers, CVVs, or unnecessary sensitive PII are stored; checkout captures only shipping contact fields needed for demo order fulfillment.

---

## 2. Entity-Relationship Overview

```text
products (1) <------- (*) order_items (*) -------> (1) orders
                                                        ^
experiments (1) <--- (*) experiment_assignments         |
                              |                         |
                              v                         |
                      analytics_events (*) -------------+ (optional order_id)

auth.users (Supabase) (1) <---> (1) user_profiles (role: 'admin' | 'customer')
```

---

## 3. Table Definitions (PostgreSQL DDL Design)

### 3.1 `user_profiles` (Admin RBAC)
Links to Supabase `auth.users` to enforce admin authorization.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Supabase Auth user ID |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Admin email address |
| `role` | `TEXT` | `NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))` | Role-based access control |
| `full_name` | `TEXT` | `NULL` | Display name |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Record creation time |

---

### 3.2 `products`
Stores storefront catalog items (identical across Checkout A and Checkout B).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Product identifier |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | URL-friendly identifier |
| `name` | `TEXT` | `NOT NULL` | Product title |
| `short_description` | `TEXT` | `NOT NULL` | Card summary |
| `description` | `TEXT` | `NOT NULL` | Detailed product copy |
| `category` | `TEXT` | `NOT NULL` | Product category |
| `price_cents` | `INTEGER` | `NOT NULL CHECK (price_cents >= 0)` | Authoritative unit price in smallest currency unit (e.g., paise/cents) |
| `currency` | `TEXT` | `NOT NULL DEFAULT 'INR'` | Currency code |
| `image_url` | `TEXT` | `NOT NULL` | Primary product image URL |
| `gallery_urls` | `JSONB` | `NOT NULL DEFAULT '[]'::jsonb` | Additional image URLs |
| `stock_quantity` | `INTEGER` | `NOT NULL DEFAULT 100 CHECK (stock_quantity >= 0)` | Available demo stock |
| `rating` | `NUMERIC(2,1)` | `NOT NULL DEFAULT 4.5` | Demo average rating |
| `is_featured` | `BOOLEAN` | `NOT NULL DEFAULT false` | Featured on homepage |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Soft-delete / availability flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp |

**Indexes**: `idx_products_category` on `(category)`, `idx_products_active` on `(is_active)`.

---

### 3.3 `experiments`
Stores local metadata and fallback configuration mirrored/synced with Flagsmith.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Experiment UUID |
| `experiment_key` | `TEXT` | `NOT NULL UNIQUE` | Matches Flagsmith flag key (`checkout_experience`) |
| `name` | `TEXT` | `NOT NULL` | Human-readable name |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Hypothesis & notes |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed'))` | Lifecycle status |
| `variant_a_key` | `TEXT` | `NOT NULL DEFAULT 'checkout_a'` | Control variant identifier |
| `variant_b_key` | `TEXT` | `NOT NULL DEFAULT 'checkout_b'` | Treatment variant identifier |
| `traffic_split_a` | `INTEGER` | `NOT NULL DEFAULT 50 CHECK (traffic_split_a BETWEEN 0 AND 100)` | Fallback % weight for Variant A |
| `traffic_split_b` | `INTEGER` | `NOT NULL DEFAULT 50 CHECK (traffic_split_b BETWEEN 0 AND 100)` | Fallback % weight for Variant B (`a + b = 100`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp |

**Constraint**: `CHECK (traffic_split_a + traffic_split_b = 100)`.

---

### 3.4 `experiment_assignments`
Persists sticky visitor-to-variant allocations across sessions.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Assignment ID |
| `experiment_key` | `TEXT` | `NOT NULL REFERENCES experiments(experiment_key) ON DELETE CASCADE` | Experiment identifier |
| `visitor_id` | `UUID` | `NOT NULL` | Persistent browser visitor UUID |
| `variant` | `TEXT` | `NOT NULL CHECK (variant IN ('checkout_a', 'checkout_b'))` | Assigned checkout group |
| `assignment_source` | `TEXT` | `NOT NULL CHECK (assignment_source IN ('flagsmith', 'fallback_hash', 'override'))` | Tracks whether Flagsmith or fallback assigned the user |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Initial assignment timestamp |
| `last_seen_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Updated on repeat visits |
| `is_demo_data` | `BOOLEAN` | `NOT NULL DEFAULT false` | Live vs seeded flag |

**Unique Constraint**: `UNIQUE (experiment_key, visitor_id)` — guarantees cross-session stickiness.  
**Indexes**: `idx_assignments_variant_date` on `(experiment_key, variant, assigned_at)`.

---

### 3.5 `orders`
Stores completed demo orders with authoritative server-computed totals and assigned variant.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Order UUID |
| `order_number` | `TEXT` | `NOT NULL UNIQUE` | Human-readable ref (e.g., `ORD-20261129-XXXX`) |
| `visitor_id` | `UUID` | `NOT NULL` | Persistent visitor ID |
| `session_id` | `UUID` | `NOT NULL` | Session ID at order time |
| `checkout_attempt_id` | `UUID` | `NOT NULL UNIQUE` | Prevents duplicate order creation per checkout attempt |
| `experiment_key` | `TEXT` | `NOT NULL DEFAULT 'checkout_experience'` | Experiment key |
| `variant` | `TEXT` | `NOT NULL CHECK (variant IN ('checkout_a', 'checkout_b'))` | Variant used for checkout |
| `customer_name` | `TEXT` | `NOT NULL` | Full name |
| `customer_email` | `TEXT` | `NOT NULL` | Email address |
| `customer_phone` | `TEXT` | `NOT NULL` | Phone number |
| `shipping_address` | `TEXT` | `NOT NULL` | Street / apartment address |
| `shipping_city` | `TEXT` | `NOT NULL` | City |
| `shipping_state` | `TEXT` | `NOT NULL` | State |
| `shipping_pincode` | `TEXT` | `NOT NULL` | 6-digit PIN / postal code |
| `subtotal_cents` | `INTEGER` | `NOT NULL CHECK (subtotal_cents >= 0)` | Server-computed item subtotal |
| `shipping_cents` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0)` | Shipping fee (identical across A & B) |
| `tax_cents` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (tax_cents >= 0)` | Tax (identical across A & B) |
| `total_cents` | `INTEGER` | `NOT NULL CHECK (total_cents >= 0)` | Authoritative final total |
| `currency` | `TEXT` | `NOT NULL DEFAULT 'INR'` | Currency |
| `status` | `TEXT` | `NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))` | Demo order status |
| `is_demo_order` | `BOOLEAN` | `NOT NULL DEFAULT true` | Indicates simulated demo payment flow |
| `is_demo_data` | `BOOLEAN` | `NOT NULL DEFAULT false` | Live user order (`false`) vs seeded analytics (`true`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Completion timestamp |

**Indexes**: `idx_orders_variant_created` on `(variant, created_at)`, `idx_orders_visitor` on `(visitor_id)`.

---

### 3.6 `order_items`
Line items belonging to an order.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Line item ID |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Parent order |
| `product_id` | `UUID` | `NOT NULL REFERENCES products(id)` | Purchased product |
| `product_name` | `TEXT` | `NOT NULL` | Snapshot of product name at order time |
| `unit_price_cents` | `INTEGER` | `NOT NULL CHECK (unit_price_cents >= 0)` | Snapshot of authoritative unit price |
| `quantity` | `INTEGER` | `NOT NULL CHECK (quantity > 0)` | Quantity ordered |
| `line_total_cents` | `INTEGER` | `NOT NULL CHECK (line_total_cents >= 0)` | `unit_price_cents * quantity` |

**Indexes**: `idx_order_items_order_id` on `(order_id)`.

---

### 3.7 `analytics_events`
Stores all storefront, funnel, exposure, completion, and abandonment events.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Event UUID |
| `idempotency_key` | `TEXT` | `NOT NULL UNIQUE` | Deduplication key (e.g., `checkout_started:<attempt_id>`) |
| `event_name` | `TEXT` | `NOT NULL CHECK (event_name IN ('page_view', 'product_view', 'add_to_cart', 'experiment_exposed', 'checkout_started', 'personal_details_completed', 'delivery_details_completed', 'checkout_completed', 'checkout_abandoned'))` | Strictly typed event enum |
| `visitor_id` | `UUID` | `NOT NULL` | Persistent visitor UUID |
| `session_id` | `UUID` | `NOT NULL` | Session UUID |
| `checkout_attempt_id` | `UUID` | `NULL` | Scopes a single checkout funnel attempt |
| `experiment_key` | `TEXT` | `NOT NULL DEFAULT 'checkout_experience'` | Experiment context |
| `variant` | `TEXT` | `NULL CHECK (variant IN ('checkout_a', 'checkout_b'))` | Active variant when event fired |
| `product_id` | `UUID` | `NULL REFERENCES products(id) ON DELETE SET NULL` | Optional product reference |
| `order_id` | `UUID` | `NULL REFERENCES orders(id) ON DELETE SET NULL` | Linked order on `checkout_completed` |
| `page_path` | `TEXT` | `NULL` | Route path (e.g., `/checkout`) |
| `metadata` | `JSONB` | `NOT NULL DEFAULT '{}'::jsonb` | Extra non-PII context (e.g., `step`, `abandon_reason`, `cart_value_cents`) |
| `is_demo_data` | `BOOLEAN` | `NOT NULL DEFAULT false` | Live vs seeded flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Event timestamp |

**Indexes**:
- `idx_events_name_created` on `(event_name, created_at)`
- `idx_events_variant_name_created` on `(variant, event_name, created_at)`
- `idx_events_attempt` on `(checkout_attempt_id)` WHERE `checkout_attempt_id IS NOT NULL`
- `idx_events_visitor_session` on `(visitor_id, session_id)`

---

## 4. Metric & Conversion Denominator Definitions

To guarantee zero ambiguity in the Admin Dashboard:

| Metric | Numerator | Denominator | Notes |
| :--- | :--- | :--- | :--- |
| **Total Visitors** | `COUNT(DISTINCT visitor_id)` across `analytics_events` (`page_view`) or `experiment_assignments` | N/A | Filtered by date range & `is_demo_data` |
| **Checkout Conversion Rate (Variant A / B)** | `COUNT(DISTINCT checkout_attempt_id)` with `checkout_completed` for variant | `COUNT(DISTINCT checkout_attempt_id)` with `checkout_started` for variant | Primary A/B comparison KPI |
| **Visitor-to-Order Rate** | `COUNT(DISTINCT visitor_id)` with `checkout_completed` | `COUNT(DISTINCT visitor_id)` assigned/exposed to variant | Secondary macro conversion KPI |
| **Abandonment Rate (Variant A / B)** | `COUNT(DISTINCT checkout_attempt_id)` with `checkout_abandoned` (excluding any attempt that also has `checkout_completed`) | `COUNT(DISTINCT checkout_attempt_id)` with `checkout_started` | Reflects incomplete checkouts |
| **Funnel Step Conversion (Checkout B)** | Distinct `checkout_attempt_id` reaching step (`personal_details_completed`, `delivery_details_completed`, `checkout_completed`) | Distinct `checkout_attempt_id` with `checkout_started` | Shows exact step-by-step drop-off |

---

## 5. Row Level Security (RLS) Policy Plan

- **`products`**: `SELECT` allowed for `anon` and `authenticated` where `is_active = true`. `INSERT/UPDATE/DELETE` restricted to `service_role` / `admin`.
- **`user_profiles`**: Users can `SELECT` their own profile (`auth.uid() = id`). Only `service_role` modifies roles.
- **`experiments`, `experiment_assignments`, `orders`, `order_items`, `analytics_events`**: RLS enabled with **no public `anon` policies**; all reads and writes are mediated through the Express API (`service_role`), enforcing server-side validation, deduplication, and admin JWT checks.
