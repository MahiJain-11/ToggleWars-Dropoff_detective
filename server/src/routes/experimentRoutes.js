import { Router } from 'express';

export function createExperimentRouter(experimentService) {
  const router = Router();

  router.post('/assign', async (req, res, next) => {
    try {
      const result = await experimentService.assignVisitor(req.body);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
