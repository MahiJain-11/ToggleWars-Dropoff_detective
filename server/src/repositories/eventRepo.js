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

export function createEventRepo(supabase) {
  return {
    async findByIdempotencyKey(idempotencyKey) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('analytics_events')
        .select('id, idempotency_key, event_name, created_at')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to check event idempotency.');
      return data || null;
    },

    async hasCompletedAttempt(checkoutAttemptId) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('analytics_events')
        .select('id')
        .eq('checkout_attempt_id', checkoutAttemptId)
        .eq('event_name', 'checkout_completed')
        .limit(1)
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to verify checkout attempt completion.');
      return Boolean(data);
    },

    async insertEvent(event) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('analytics_events')
        .insert({ ...event, is_demo_data: false })
        .select('id, idempotency_key, event_name, variant, created_at')
        .single();

      if (error) {
        if (error.code === '23505') {
          const existing = await this.findByIdempotencyKey(event.idempotency_key);
          return { event: existing, deduplicated: true };
        }
        throw new AppError(500, 'EVENT_WRITE_FAILED', 'Failed to persist analytics event.');
      }

      return { event: data, deduplicated: false };
    },

    async reconcileStaleCheckouts(olderThanMinutes = 30) {
      if (!supabase) return 0;
      const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000).toISOString();

      const { data: startedEvents, error } = await supabase
        .from('analytics_events')
        .select('visitor_id, session_id, checkout_attempt_id, experiment_key, variant, created_at')
        .eq('event_name', 'checkout_started')
        .eq('is_demo_data', false)
        .lt('created_at', cutoff)
        .limit(200);

      if (error || !startedEvents?.length) return 0;

      const attemptIds = startedEvents.map((e) => e.checkout_attempt_id).filter(Boolean);
      if (attemptIds.length === 0) return 0;

      const { data: terminalEvents } = await supabase
        .from('analytics_events')
        .select('checkout_attempt_id')
        .in('checkout_attempt_id', attemptIds)
        .in('event_name', ['checkout_completed', 'checkout_abandoned']);

      const closedSet = new Set((terminalEvents || []).map((e) => e.checkout_attempt_id));
      let reconciled = 0;

      for (const started of startedEvents) {
        if (!started.checkout_attempt_id || closedSet.has(started.checkout_attempt_id)) continue;
        const result = await this.insertEvent({
          idempotency_key: `checkout_abandoned:${started.checkout_attempt_id}`,
          event_name: 'checkout_abandoned',
          visitor_id: started.visitor_id,
          session_id: started.session_id,
          checkout_attempt_id: started.checkout_attempt_id,
          experiment_key: started.experiment_key || 'checkout_experience',
          variant: started.variant || 'checkout_a',
          page_path: '/checkout',
          metadata: { reason: 'session_timeout_30m' }
        });
        if (!result.deduplicated) reconciled += 1;
      }

      return reconciled;
    }
  };
}
