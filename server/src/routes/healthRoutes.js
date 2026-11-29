import { Router } from 'express';
import { env } from '../config/env.js';

export function createHealthRouter({ supabase, checkFlagsmithHealth } = {}) {
  const router = Router();

  router.get('/', async (_req, res) => {
    let database = env.hasSupabase ? 'configured' : 'unconfigured';
    if (supabase && env.hasSupabase) {
      const { error } = await supabase.from('products').select('id').limit(1);
      database = error ? 'error' : 'connected';
    }

    let flagsmith = env.hasFlagsmith ? 'configured' : 'fallback_only';
    if (checkFlagsmithHealth && env.hasFlagsmith) {
      flagsmith = await checkFlagsmithHealth();
    }

    res.json({
      success: true,
      data: {
        status: 'ok',
        database,
        flagsmith,
        timestamp: new Date().toISOString()
      }
    });
  });

  return router;
}
