import { Router } from 'express';
import { orderLimiter } from '../middleware/rateLimiter.js';

export function createOrderRouter(orderService) {
  const router = Router();

  router.post('/', orderLimiter, async (req, res, next) => {
    try {
      const result = await orderService.placeDemoOrder(req.body);
      res.status(result.deduplicated ? 200 : 201).json({
        success: true,
        data: result.order,
        deduplicated: result.deduplicated
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
