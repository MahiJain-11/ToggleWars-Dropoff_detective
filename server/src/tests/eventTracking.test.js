import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { ALLOWED_EVENTS } from '../utils/validators.js';

function createInMemoryEventRepo() {
  const events = [];
  return {
    events,
    async findByIdempotencyKey(key) {
      return events.find((e) => e.idempotency_key === key) || null;
    },
    async hasCompletedAttempt(attemptId) {
      return events.some((e) => e.checkout_attempt_id === attemptId && e.event_name === 'checkout_completed');
    },
    async insertEvent(event) {
      const existing = events.find((e) => e.idempotency_key === event.idempotency_key);
      if (existing) return { event: existing, deduplicated: true };
      const saved = { id: `evt-${events.length + 1}`, ...event, created_at: new Date().toISOString() };
      events.push(saved);
      return { event: saved, deduplicated: false };
    }
  };
}

describe('Module 7: Event Tracking, Deduplication & Abandonment', () => {
  let app;
  let eventRepo;
  const visitorId = '550e8400-e29b-41d4-a716-446655440000';
  const sessionId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const attemptId = '8f14e45f-ceea-467a-9a12-1234567890ab';

  beforeEach(() => {
    eventRepo = createInMemoryEventRepo();
    app = createApp({
      supabase: null,
      eventRepo
    });
  });

  it('records all supported funnel events and deduplicates repeated idempotency keys', async () => {
    const abandonAttemptId = '9f14e45f-ceea-467a-9a12-1234567890ac';
    for (const eventName of ALLOWED_EVENTS) {
      const targetAttempt = eventName === 'checkout_abandoned' ? abandonAttemptId : attemptId;
      const res = await request(app).post('/api/events').send({
        idempotency_key: `${eventName}:${targetAttempt}`,
        event_name: eventName,
        visitor_id: visitorId,
        session_id: sessionId,
        checkout_attempt_id: targetAttempt,
        variant: 'checkout_b'
      });
      expect(res.status).toBe(201);
      expect(res.body.deduplicated).toBe(false);
    }

    const dup = await request(app).post('/api/events').send({
      idempotency_key: `checkout_started:${attemptId}`,
      event_name: 'checkout_started',
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: attemptId,
      variant: 'checkout_b'
    });
    expect(dup.status).toBe(200);
    expect(dup.body.deduplicated).toBe(true);
    expect(eventRepo.events).toHaveLength(ALLOWED_EVENTS.length);
  });

  it('ignores checkout_abandoned if checkout_completed already exists for the attempt', async () => {
    await request(app).post('/api/events').send({
      idempotency_key: `checkout_completed:${attemptId}`,
      event_name: 'checkout_completed',
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: attemptId,
      variant: 'checkout_a'
    });

    const abandoned = await request(app)
      .post('/api/events/beacon')
      .set('Content-Type', 'text/plain')
      .send(
        JSON.stringify({
          idempotency_key: `checkout_abandoned:${attemptId}`,
          event_name: 'checkout_abandoned',
          visitor_id: visitorId,
          session_id: sessionId,
          checkout_attempt_id: attemptId,
          variant: 'checkout_a'
        })
      );

    expect(abandoned.status).toBe(200);
    expect(abandoned.body.deduplicated).toBe(true);
    expect(eventRepo.events).toHaveLength(1);
    expect(eventRepo.events[0].event_name).toBe('checkout_completed');
  });

  it('rejects invalid event names with 400', async () => {
    const res = await request(app).post('/api/events').send({
      idempotency_key: 'bad-1',
      event_name: 'unknown_event',
      visitor_id: visitorId,
      session_id: sessionId
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
