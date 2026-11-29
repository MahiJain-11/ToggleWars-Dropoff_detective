import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { getSupabaseAdmin } from './config/supabaseAdmin.js';
import { createFlagsmithEvaluator } from './config/flagsmithClient.js';
import { publicApiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRequireAdmin, createSupabaseAuthVerifier } from './middleware/requireAdmin.js';
import { createProductRepo } from './repositories/productRepo.js';
import { createOrderRepo } from './repositories/orderRepo.js';
import { createExperimentRepo } from './repositories/experimentRepo.js';
import { createEventRepo } from './repositories/eventRepo.js';
import { createAnalyticsRepo } from './repositories/analyticsRepo.js';
import { createProductService } from './services/productService.js';
import { createOrderService } from './services/orderService.js';
import { createExperimentService } from './services/experimentService.js';
import { createEventService } from './services/eventService.js';
import { createAnalyticsService } from './services/analyticsService.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { createProductRouter } from './routes/productRoutes.js';
import { createOrderRouter } from './routes/orderRoutes.js';
import { createExperimentRouter } from './routes/experimentRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { createAdminRouter } from './routes/adminRoutes.js';

export function createApp(deps = {}) {
  const app = express();
  const supabase = deps.supabase !== undefined ? deps.supabase : getSupabaseAdmin();

  const productRepo = deps.productRepo || createProductRepo(supabase);
  const orderRepo = deps.orderRepo || createOrderRepo(supabase);
  const experimentRepo = deps.experimentRepo || createExperimentRepo(supabase);
  const eventRepo = deps.eventRepo || createEventRepo(supabase);
  const analyticsRepo = deps.analyticsRepo || createAnalyticsRepo(supabase);
  const flagsmithEvaluator = deps.flagsmithEvaluator || createFlagsmithEvaluator();

  const productService = createProductService(productRepo);
  const experimentService = createExperimentService({ experimentRepo, flagsmithEvaluator });
  const eventService = deps.eventService || createEventService({ eventRepo });
  const orderService = createOrderService({
    productRepo,
    orderRepo,
    experimentRepo,
    eventService: deps.eventRepo || deps.eventService || supabase ? eventService : null
  });
  const analyticsService = createAnalyticsService({
    analyticsRepo,
    eventService: deps.eventRepo || deps.eventService || supabase ? eventService : null,
    flagsmithEvaluator
  });

  const authVerifier = deps.authVerifier || createSupabaseAuthVerifier(supabase);
  const requireAdmin = createRequireAdmin(authVerifier);

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((s) => s.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));
  app.use('/api', publicApiLimiter);

  app.use(
    '/api/health',
    createHealthRouter({
      supabase,
      checkFlagsmithHealth: deps.checkFlagsmithHealth || (() => flagsmithEvaluator.checkHealth())
    })
  );
  app.use('/api/products', createProductRouter(productService));
  app.use('/api/experiments', deps.experimentRouter || createExperimentRouter(experimentService));
  app.use('/api/events', deps.eventRouter || createEventRouter(eventService));
  app.use('/api/orders', createOrderRouter(orderService));
  app.use('/api/admin', deps.adminRouter || createAdminRouter({ requireAdmin, analyticsService }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
