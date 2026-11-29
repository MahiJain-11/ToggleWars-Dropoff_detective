import { AppError } from '../middleware/errorHandler.js';
import { validateEventPayload } from '../utils/validators.js';

export function createEventService({ eventRepo }) {
  return {
    async recordEvent(rawPayload) {
      const check = validateEventPayload(rawPayload);
      if (!check.valid) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid analytics event payload.', check.errors);
      }

      const event = check.sanitized;

      // Never record checkout_abandoned if this checkout attempt already completed
      if (event.event_name === 'checkout_abandoned' && event.checkout_attempt_id) {
        const completed = await eventRepo.hasCompletedAttempt(event.checkout_attempt_id);
        if (completed) {
          return { event: null, deduplicated: true, skipped_reason: 'already_completed' };
        }
      }

      const existing = await eventRepo.findByIdempotencyKey(event.idempotency_key);
      if (existing) {
        return { event: existing, deduplicated: true };
      }

      return eventRepo.insertEvent(event);
    },

    async reconcileStaleCheckouts(minutes = 30) {
      if (!eventRepo?.reconcileStaleCheckouts) return 0;
      return eventRepo.reconcileStaleCheckouts(minutes);
    }
  };
}
