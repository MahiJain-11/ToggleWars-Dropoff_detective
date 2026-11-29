import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { allocateVariantByHash } from '../utils/hashAllocator.js';

function createInMemoryExperimentRepo(configOverride = null) {
  const assignments = new Map();
  const config = configOverride || {
    experiment_key: 'checkout_experience',
    name: 'Checkout A vs B',
    status: 'active',
    variant_a_key: 'checkout_a',
    variant_b_key: 'checkout_b',
    traffic_split_a: 50,
    traffic_split_b: 50
  };

  return {
    async getExperimentConfig() {
      return config;
    },
    async findAssignment(experimentKey, visitorId) {
      return assignments.get(`${experimentKey}:${visitorId}`) || null;
    },
    async touchLastSeen(experimentKey, visitorId) {
      const existing = assignments.get(`${experimentKey}:${visitorId}`);
      if (existing) existing.last_seen_at = new Date().toISOString();
    },
    async createAssignment(record) {
      const key = `${record.experiment_key}:${record.visitor_id}`;
      if (!assignments.has(key)) {
        assignments.set(key, { ...record, assigned_at: new Date().toISOString(), last_seen_at: new Date().toISOString() });
      }
      return assignments.get(key);
    }
  };
}

describe('Module 4: Hash Fallback & Flagsmith Experiment Engine', () => {
  it('allocates visitors deterministically and approximates 50/50 distribution', () => {
    const visitor = '550e8400-e29b-41d4-a716-446655440000';
    const first = allocateVariantByHash('checkout_experience', visitor, 50, 50);
    for (let i = 0; i < 20; i += 1) {
      expect(allocateVariantByHash('checkout_experience', visitor, 50, 50)).toBe(first);
    }

    let countA = 0;
    const total = 2000;
    for (let i = 0; i < total; i += 1) {
      const id = crypto.randomUUID();
      if (allocateVariantByHash('checkout_experience', id, 50, 50) === 'checkout_a') {
        countA += 1;
      }
    }
    const shareA = countA / total;
    expect(shareA).toBeGreaterThan(0.45);
    expect(shareA).toBeLessThan(0.55);
  });

  it('uses Flagsmith assignment and keeps sticky variant across repeat visits', async () => {
    let flagsmithVariant = 'checkout_b';
    const experimentRepo = createInMemoryExperimentRepo();
    const app = createApp({
      supabase: null,
      experimentRepo,
      flagsmithEvaluator: {
        async evaluateVariant() {
          return { variant: flagsmithVariant, source: 'flagsmith' };
        },
        async checkHealth() {
          return 'connected';
        }
      }
    });

    const visitorId = '550e8400-e29b-41d4-a716-446655440011';
    const first = await request(app).post('/api/experiments/assign').send({ visitor_id: visitorId });
    expect(first.status).toBe(200);
    expect(first.body.data.variant).toBe('checkout_b');
    expect(first.body.data.assignment_source).toBe('flagsmith');
    expect(first.body.data.is_new_assignment).toBe(true);

    // Simulate Flagsmith switching output later; visitor must remain sticky on checkout_b
    flagsmithVariant = 'checkout_a';
    const second = await request(app).post('/api/experiments/assign').send({ visitor_id: visitorId });
    expect(second.status).toBe(200);
    expect(second.body.data.variant).toBe('checkout_b');
    expect(second.body.data.is_new_assignment).toBe(false);
  });

  it('falls back to deterministic hash when Flagsmith is unavailable', async () => {
    const experimentRepo = createInMemoryExperimentRepo();
    const app = createApp({
      supabase: null,
      experimentRepo,
      flagsmithEvaluator: {
        async evaluateVariant() {
          return { variant: null, source: 'flagsmith_error' };
        },
        async checkHealth() {
          return 'degraded_fallback';
        }
      }
    });

    const visitorId = '550e8400-e29b-41d4-a716-446655440099';
    const res = await request(app).post('/api/experiments/assign').send({ visitor_id: visitorId });
    expect(res.status).toBe(200);
    expect(['checkout_a', 'checkout_b']).toContain(res.body.data.variant);
    expect(res.body.data.assignment_source).toBe('fallback_hash');
  });
});
