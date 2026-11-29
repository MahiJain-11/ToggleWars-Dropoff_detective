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

export function createExperimentRepo(supabase) {
  return {
    async getExperimentConfig(experimentKey) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('experiments')
        .select('experiment_key, name, status, variant_a_key, variant_b_key, traffic_split_a, traffic_split_b')
        .eq('experiment_key', experimentKey)
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to read experiment configuration.');
      return data || null;
    },

    async findAssignment(experimentKey, visitorId) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('experiment_assignments')
        .select('id, experiment_key, visitor_id, variant, assignment_source, assigned_at, last_seen_at')
        .eq('experiment_key', experimentKey)
        .eq('visitor_id', visitorId)
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_QUERY_FAILED', 'Failed to look up experiment assignment.');
      return data || null;
    },

    async touchLastSeen(experimentKey, visitorId) {
      assertDb(supabase);
      await supabase
        .from('experiment_assignments')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('experiment_key', experimentKey)
        .eq('visitor_id', visitorId);
    },

    async createAssignment({ experiment_key, visitor_id, variant, assignment_source }) {
      assertDb(supabase);
      const { data, error } = await supabase
        .from('experiment_assignments')
        .upsert(
          {
            experiment_key,
            visitor_id,
            variant,
            assignment_source,
            is_demo_data: false
          },
          { onConflict: 'experiment_key,visitor_id', ignoreDuplicates: true }
        )
        .select('id, experiment_key, visitor_id, variant, assignment_source, assigned_at, last_seen_at')
        .maybeSingle();

      if (error) throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to persist experiment assignment.');
      if (data) return data;

      // In case concurrent request inserted first, return the persisted row
      return this.findAssignment(experiment_key, visitor_id);
    }
  };
}
