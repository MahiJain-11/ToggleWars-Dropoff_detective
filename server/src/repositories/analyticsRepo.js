import { AppError } from '../middleware/errorHandler.js';

function assertDb(supabase) {
  if (!supabase) {
    throw new AppError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'Supabase PostgreSQL is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.'
    );
  }
}

export function createAnalyticsRepo(supabase) {
  return {
    async getAnalyticsRecords({ startIso, endIso, includeDemo = false }) {
      assertDb(supabase);

      let eventsQ = supabase
        .from('analytics_events')
        .select('event_name, visitor_id, session_id, checkout_attempt_id, variant, is_demo_data, created_at')
        .gte('created_at', startIso)
        .lte('created_at', endIso);

      let assignQ = supabase
        .from('experiment_assignments')
        .select('visitor_id, variant, assignment_source, assigned_at, is_demo_data')
        .gte('assigned_at', startIso)
        .lte('assigned_at', endIso);

      let ordersQ = supabase
        .from('orders')
        .select('id, variant, total_cents, status, is_demo_data, created_at')
        .eq('status', 'confirmed')
        .gte('created_at', startIso)
        .lte('created_at', endIso);

      if (!includeDemo) {
        eventsQ = eventsQ.eq('is_demo_data', false);
        assignQ = assignQ.eq('is_demo_data', false);
        ordersQ = ordersQ.eq('is_demo_data', false);
      }

      const [eventsRes, assignRes, ordersRes, liveCountRes, demoCountRes] = await Promise.all([
        eventsQ,
        assignQ,
        ordersQ,
        supabase.from('analytics_events').select('id', { count: 'exact', head: true }).eq('is_demo_data', false),
        supabase.from('analytics_events').select('id', { count: 'exact', head: true }).eq('is_demo_data', true)
      ]);

      if (eventsRes.error || assignRes.error || ordersRes.error) {
        throw new AppError(500, 'ANALYTICS_QUERY_FAILED', 'Failed to query analytics records.');
      }

      return {
        events: eventsRes.data || [],
        assignments: assignRes.data || [],
        orders: ordersRes.data || [],
        live_events_count: liveCountRes.count || 0,
        demo_events_count: demoCountRes.count || 0
      };
    },

    async getOrders({ page = 1, limit = 20, variant = 'all', includeDemo = false, startIso, endIso }) {
      assertDb(supabase);
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      let query = supabase
        .from('orders')
        .select(
          'id, order_number, variant, customer_name, customer_email, shipping_city, total_cents, currency, status, is_demo_order, is_demo_data, created_at',
          { count: 'exact' }
        )
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (variant === 'checkout_a' || variant === 'checkout_b') {
        query = query.eq('variant', variant);
      }
      if (!includeDemo) {
        query = query.eq('is_demo_data', false);
      }

      const { data, count, error } = await query;
      if (error) throw new AppError(500, 'ANALYTICS_QUERY_FAILED', 'Failed to fetch orders list.');
      return {
        items: data || [],
        total: count || 0,
        page,
        limit
      };
    },

    async getExperimentSummary() {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('experiments')
        .select('*')
        .eq('experiment_key', 'checkout_experience')
        .maybeSingle();

      if (error) throw new AppError(500, 'ANALYTICS_QUERY_FAILED', 'Failed to load experiment metadata.');
      return data || null;
    }
  };
}
