import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { allocateVariantByHash } from '../utils/hashAllocator.js';
import { ALLOWED_VARIANTS, cleanText, isUuid } from '../utils/validators.js';

export function createExperimentService({ experimentRepo, flagsmithEvaluator }) {
  return {
    async assignVisitor({ visitor_id, experiment_key } = {}) {
      if (!isUuid(visitor_id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Valid visitor_id UUID is required.');
      }

      const expKey = cleanText(experiment_key) || env.defaultExperimentKey;

      // 1. Sticky check: always preserve prior assignment across sessions
      const existing = await experimentRepo.findAssignment(expKey, visitor_id);
      if (existing) {
        await experimentRepo.touchLastSeen(expKey, visitor_id);
        return {
          experiment_key: expKey,
          variant: existing.variant,
          assignment_source: existing.assignment_source,
          is_new_assignment: false
        };
      }

      // 2. Fetch local experiment config (used for status & fallback weights)
      const config = await experimentRepo.getExperimentConfig(expKey);
      const splitA = config?.traffic_split_a ?? env.fallbackSplitA;
      const splitB = config?.traffic_split_b ?? env.fallbackSplitB;

      let chosenVariant = null;
      let source = 'fallback_hash';

      if (config && config.status !== 'active') {
        chosenVariant = ALLOWED_VARIANTS[0];
        source = 'override';
      } else {
        // 3. Query Flagsmith first; gracefully fall back to deterministic hash on unavailability
        const flagResult = await flagsmithEvaluator.evaluateVariant(visitor_id, expKey);
        if (flagResult?.variant && ALLOWED_VARIANTS.includes(flagResult.variant)) {
          chosenVariant = flagResult.variant;
          source = 'flagsmith';
        } else {
          chosenVariant = allocateVariantByHash(expKey, visitor_id, splitA, splitB);
          source = 'fallback_hash';
        }
      }

      const persisted = await experimentRepo.createAssignment({
        experiment_key: expKey,
        visitor_id,
        variant: chosenVariant,
        assignment_source: source
      });

      return {
        experiment_key: expKey,
        variant: persisted?.variant || chosenVariant,
        assignment_source: persisted?.assignment_source || source,
        is_new_assignment: true
      };
    }
  };
}
