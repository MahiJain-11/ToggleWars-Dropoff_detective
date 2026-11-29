-- ============================================================================
-- 002_demo_analytics_seed.sql (OPTIONAL SEED FOR HISTORICAL DEMO CHARTS)
-- Clearly tagged with is_demo_data = true so Admin Dashboard separates it from live data.
-- ============================================================================

-- Safe re-run cleanup of previous demo analytics rows only
DELETE FROM public.analytics_events WHERE is_demo_data = true;
DELETE FROM public.orders WHERE is_demo_data = true;
DELETE FROM public.experiment_assignments WHERE is_demo_data = true;

-- Generate 20 synthetic demo visitors (10 Checkout A, 10 Checkout B) across the last 7 days
DO $$
DECLARE
  i INTEGER;
  v_visitor UUID;
  v_session UUID;
  v_attempt UUID;
  v_order UUID;
  v_variant TEXT;
  v_day TIMESTAMPTZ;
  v_completed BOOLEAN;
BEGIN
  FOR i IN 1..20 LOOP
    v_visitor := gen_random_uuid();
    v_session := gen_random_uuid();
    v_attempt := gen_random_uuid();
    v_variant := CASE WHEN i % 2 = 1 THEN 'checkout_a' ELSE 'checkout_b' END;
    v_day := NOW() - ((i % 7) || ' days')::INTERVAL - ((i * 15) || ' minutes')::INTERVAL;
    -- Demo illustrative pattern: 4/10 complete on A, 6/10 complete on B
    v_completed := CASE
      WHEN v_variant = 'checkout_a' AND i <= 7 THEN true
      WHEN v_variant = 'checkout_b' AND i <= 12 THEN true
      ELSE false
    END;

    INSERT INTO public.experiment_assignments (experiment_key, visitor_id, variant, assignment_source, assigned_at, last_seen_at, is_demo_data)
    VALUES ('checkout_experience', v_visitor, v_variant, 'flagsmith', v_day, v_day, true);

    INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, experiment_key, variant, page_path, is_demo_data, created_at)
    VALUES ('demo_pv_' || i, 'page_view', v_visitor, v_session, 'checkout_experience', v_variant, '/', true, v_day);

    INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, experiment_key, variant, product_id, page_path, is_demo_data, created_at)
    VALUES ('demo_prod_' || i, 'product_view', v_visitor, v_session, 'checkout_experience', v_variant, '11111111-1111-4111-8111-111111111101', '/products/aether-anc-headphones', true, v_day + INTERVAL '1 minute');

    INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, experiment_key, variant, product_id, page_path, is_demo_data, created_at)
    VALUES ('demo_atc_' || i, 'add_to_cart', v_visitor, v_session, 'checkout_experience', v_variant, '11111111-1111-4111-8111-111111111101', '/products/aether-anc-headphones', true, v_day + INTERVAL '2 minutes');

    INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, is_demo_data, created_at)
    VALUES ('demo_exp_' || i, 'experiment_exposed', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', true, v_day + INTERVAL '3 minutes');

    INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, is_demo_data, created_at)
    VALUES ('demo_cs_' || i, 'checkout_started', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', true, v_day + INTERVAL '3 minutes');

    IF v_completed THEN
      INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, is_demo_data, created_at)
      VALUES ('demo_pdc_' || i, 'personal_details_completed', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', true, v_day + INTERVAL '4 minutes');

      INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, is_demo_data, created_at)
      VALUES ('demo_ddc_' || i, 'delivery_details_completed', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', true, v_day + INTERVAL '5 minutes');

      v_order := gen_random_uuid();
      INSERT INTO public.orders (
        id, order_number, visitor_id, session_id, checkout_attempt_id, experiment_key, variant,
        customer_name, customer_email, customer_phone, shipping_address, shipping_city, shipping_state, shipping_pincode,
        subtotal_cents, shipping_cents, tax_cents, total_cents, currency, status, is_demo_order, is_demo_data, created_at
      )
      VALUES (
        v_order, 'ORD-DEMO-' || LPAD(i::text, 4, '0'), v_visitor, v_session, v_attempt, 'checkout_experience', v_variant,
        'Demo Shopper ' || i, 'demo' || i || '@example.com', '9876543210', '100 Demo Avenue', 'Bengaluru', 'Karnataka', '560001',
        1299900, 0, 0, 1299900, 'INR', 'confirmed', true, true, v_day + INTERVAL '6 minutes'
      );

      INSERT INTO public.order_items (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
      VALUES (v_order, '11111111-1111-4111-8111-111111111101', 'Aether Pro ANC Headphones', 1299900, 1, 1299900);

      INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, order_id, page_path, is_demo_data, created_at)
      VALUES ('demo_cc_' || i, 'checkout_completed', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, v_order, '/order-success', true, v_day + INTERVAL '6 minutes');
    ELSE
      IF v_variant = 'checkout_b' AND i >= 16 THEN
        INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, is_demo_data, created_at)
        VALUES ('demo_pdc_' || i, 'personal_details_completed', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', true, v_day + INTERVAL '4 minutes');
      END IF;

      INSERT INTO public.analytics_events (idempotency_key, event_name, visitor_id, session_id, checkout_attempt_id, experiment_key, variant, page_path, metadata, is_demo_data, created_at)
      VALUES ('demo_ab_' || i, 'checkout_abandoned', v_visitor, v_session, v_attempt, 'checkout_experience', v_variant, '/checkout', '{"reason":"demo_seed"}'::jsonb, true, v_day + INTERVAL '7 minutes');
    END IF;
  END LOOP;
END $$;
