import { Router } from 'express';
import { AppError } from '../middleware/errorHandler.js';

export function createEventRouter(eventService) {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const result = await eventService.recordEvent(req.body);
      res.status(result.deduplicated ? 200 : 201).json({
        success: true,
        data: result.event,
        deduplicated: result.deduplicated,
        ...(result.skipped_reason ? { skipped_reason: result.skipped_reason } : {})
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/beacon', async (req, res, next) => {
    try {
      let payload = req.body;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch {
          throw new AppError(400, 'INVALID_JSON', 'Malformed JSON beacon payload.');
        }
      }
      const result = await eventService.recordEvent(payload);
      res.status(result.deduplicated ? 200 : 201).json({
        success: true,
        deduplicated: result.deduplicated
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
