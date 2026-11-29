-- ============================================================================
-- 001_initial_schema.sql
-- Full-Stack E-Commerce A/B Testing & Analytics Platform (Supabase PostgreSQL)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. User Profiles (Admin RBAC linked to Supabase auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Products Catalog
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_description TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  image_url TEXT NOT NULL,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_quantity INTEGER NOT NULL DEFAULT 100 CHECK (stock_quantity >= 0),
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.5 CHECK (rating >= 0 AND rating <= 5),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Experiments (Flagsmith Mirror & Local Fallback Configuration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  variant_a_key TEXT NOT NULL DEFAULT 'checkout_a',
  variant_b_key TEXT NOT NULL DEFAULT 'checkout_b',
  traffic_split_a INTEGER NOT NULL DEFAULT 50 CHECK (traffic_split_a BETWEEN 0 AND 100),
  traffic_split_b INTEGER NOT NULL DEFAULT 50 CHECK (traffic_split_b BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_traffic_split_sum CHECK (traffic_split_a + traffic_split_b = 100)
);

DROP TRIGGER IF EXISTS trg_experiments_updated_at ON public.experiments;
CREATE TRIGGER trg_experiments_updated_at
  BEFORE UPDATE ON public.experiments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.experiments (experiment_key, name, description, status, variant_a_key, variant_b_key, traffic_split_a, traffic_split_b)
VALUES (
  'checkout_experience',
  'Single-Page vs Three-Step Checkout',
  'Compares traditional single-page checkout (Checkout A) against a guided three-step wizard (Checkout B) at 50/50 split.',
  'active',
  'checkout_a',
  'checkout_b',
  50,
  50
)
ON CONFLICT (experiment_key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Experiment Assignments (Sticky Cross-Session Persistence)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experiment_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_key TEXT NOT NULL REFERENCES public.experiments(experiment_key) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  variant TEXT NOT NULL CHECK (variant IN ('checkout_a', 'checkout_b')),
  assignment_source TEXT NOT NULL CHECK (assignment_source IN ('flagsmith', 'fallback_hash', 'override')),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo_data BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT uq_experiment_visitor UNIQUE (experiment_key, visitor_id)
);

CREATE INDEX IF NOT EXISTS idx_assignments_variant_date
  ON public.experiment_assignments(experiment_key, variant, assigned_at);

-- ----------------------------------------------------------------------------
-- 5. Orders & Order Items (Demo Checkout Flow)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  visitor_id UUID NOT NULL,
  session_id UUID NOT NULL,
  checkout_attempt_id UUID NOT NULL UNIQUE,
  experiment_key TEXT NOT NULL DEFAULT 'checkout_experience',
  variant TEXT NOT NULL CHECK (variant IN ('checkout_a', 'checkout_b')),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_city TEXT NOT NULL,
  shipping_state TEXT NOT NULL,
  shipping_pincode TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  shipping_cents INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
  tax_cents INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  is_demo_order BOOLEAN NOT NULL DEFAULT true,
  is_demo_data BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_variant_created ON public.orders(variant, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_visitor ON public.orders(visitor_id);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- ----------------------------------------------------------------------------
-- 6. Analytics Events (Deduplicated Funnel & Abandonment Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  event_name TEXT NOT NULL CHECK (
    event_name IN (
      'page_view',
      'product_view',
      'add_to_cart',
      'experiment_exposed',
      'checkout_started',
      'personal_details_completed',
      'delivery_details_completed',
      'checkout_completed',
      'checkout_abandoned'
    )
  ),
  visitor_id UUID NOT NULL,
  session_id UUID NOT NULL,
  checkout_attempt_id UUID,
  experiment_key TEXT NOT NULL DEFAULT 'checkout_experience',
  variant TEXT CHECK (variant IN ('checkout_a', 'checkout_b')),
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  page_path TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo_data BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_name_created ON public.analytics_events(event_name, created_at);
CREATE INDEX IF NOT EXISTS idx_events_variant_name_created ON public.analytics_events(variant, event_name, created_at);
CREATE INDEX IF NOT EXISTS idx_events_attempt ON public.analytics_events(checkout_attempt_id) WHERE checkout_attempt_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_visitor_session ON public.analytics_events(visitor_id, session_id);

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiment_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- Public catalog read policy (active products only)
DROP POLICY IF EXISTS "Public can read active products" ON public.products;
CREATE POLICY "Public can read active products"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Authenticated users can read their own profile for role verification
DROP POLICY IF EXISTS "Users can read own profile" ON public.user_profiles;
CREATE POLICY "Users can read own profile"
  ON public.user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Note: All writes & admin analytics queries use the Express backend with SUPABASE_SERVICE_ROLE_KEY,
-- which bypasses RLS after strict server-side input validation and Admin JWT verification.
