import { Flagsmith } from '@flagsmith/nodejs';
import { env } from './env.js';
import { ALLOWED_VARIANTS } from '../utils/validators.js';

let clientInstance = null;

function getFlagsmithInstance() {
  if (!env.hasFlagsmith) return null;
  if (!clientInstance) {
    clientInstance = new Flagsmith({
      environmentKey: env.flagsmithServerKey,
      apiUrl: env.flagsmithApiUrl,
      requestTimeoutMs: env.flagsmithTimeoutMs,
      enableAnalytics: false
    });
  }
  return clientInstance;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Flagsmith evaluation timed out')), ms);
    })
  ]);
}

export function createFlagsmithEvaluator() {
  return {
    async evaluateVariant(visitorId, experimentKey = env.defaultExperimentKey) {
      const client = getFlagsmithInstance();
      if (!client) {
        return { variant: null, source: 'unconfigured' };
      }

      try {
        const flags = await withTimeout(client.getIdentityFlags(visitorId), env.flagsmithTimeoutMs);
        const enabled = flags.isFeatureEnabled(experimentKey);
        const value = flags.getFeatureValue(experimentKey);

        if (enabled && ALLOWED_VARIANTS.includes(value)) {
          return { variant: value, source: 'flagsmith' };
        }
        return { variant: null, source: 'flagsmith_disabled' };
      } catch (err) {
        console.warn('[Flagsmith Fallback]', err?.message || 'Flagsmith unavailable');
        return { variant: null, source: 'flagsmith_error' };
      }
    },

    async checkHealth() {
      const client = getFlagsmithInstance();
      if (!client) return 'fallback_only';
      try {
        await withTimeout(client.getEnvironmentFlags(), env.flagsmithTimeoutMs);
        return 'connected';
      } catch {
        return 'degraded_fallback';
      }
    }
  };
}
