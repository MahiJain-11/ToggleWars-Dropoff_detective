import crypto from 'node:crypto';
import { ALLOWED_VARIANTS } from './validators.js';

/**
 * Deterministic hash-based traffic splitter used as a fallback when Flagsmith
 * is unavailable, timed out, or unconfigured in local development.
 */
export function allocateVariantByHash(experimentKey, visitorId, splitA = 50, splitB = 50) {
  const validSplit = Number.isInteger(splitA) && Number.isInteger(splitB) && splitA >= 0 && splitB >= 0 && splitA + splitB === 100;
  const weightA = validSplit ? splitA : 50;

  const digest = crypto
    .createHash('sha256')
    .update(`${experimentKey}:${visitorId}`)
    .digest();

  const bucket = digest.readUInt32BE(0) % 100;
  return bucket < weightA ? ALLOWED_VARIANTS[0] : ALLOWED_VARIANTS[1];
}
