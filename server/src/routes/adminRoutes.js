import { Router } from 'express';

export function createAdminRouter({ requireAdmin, analyticsService }) {
  const router = Router();
  router.use(requireAdmin);

  router.get('/me', (req, res) => {
    res.json({ success: true, data: req.admin });
  });

  router.get('/analytics/overview', async (req, res, next) => {
    try {
      const { startDate, endDate, includeDemo } = req.query;
      const data = await analyticsService.getOverview({
        startDate: typeof startDate === 'string' ? startDate : undefined,
        endDate: typeof endDate === 'string' ? endDate : undefined,
        includeDemo: includeDemo === 'true'
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/analytics/funnel', async (req, res, next) => {
    try {
      const { startDate, endDate, includeDemo } = req.query;
      const data = await analyticsService.getFunnel({
        startDate: typeof startDate === 'string' ? startDate : undefined,
        endDate: typeof endDate === 'string' ? endDate : undefined,
        includeDemo: includeDemo === 'true'
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/analytics/trends', async (req, res, next) => {
    try {
      const { startDate, endDate, includeDemo } = req.query;
      const data = await analyticsService.getTrends({
        startDate: typeof startDate === 'string' ? startDate : undefined,
        endDate: typeof endDate === 'string' ? endDate : undefined,
        includeDemo: includeDemo === 'true'
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders', async (req, res, next) => {
    try {
      const { page, limit, variant, includeDemo, startDate, endDate } = req.query;
      const data = await analyticsService.getOrders({
        page,
        limit,
        variant: typeof variant === 'string' ? variant : 'all',
        includeDemo: includeDemo === 'true',
        startDate: typeof startDate === 'string' ? startDate : undefined,
        endDate: typeof endDate === 'string' ? endDate : undefined
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get('/experiments', async (_req, res, next) => {
    try {
      const data = await analyticsService.getExperimentsStatus();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
