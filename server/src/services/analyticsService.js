function parseDateRange(startDate, endDate) {
  const end = endDate ? new Date(`${endDate}T23:59:59.999Z`) : new Date();
  const validEnd = Number.isNaN(end.getTime()) ? new Date() : end;

  const defaultStart = new Date(validEnd.getTime() - 29 * 24 * 60 * 60 * 1000);
  defaultStart.setUTCHours(0, 0, 0, 0);

  const start = startDate ? new Date(`${startDate}T00:00:00.000Z`) : defaultStart;
  const validStart = Number.isNaN(start.getTime()) ? defaultStart : start;

  return {
    startIso: validStart.toISOString(),
    endIso: validEnd.toISOString()
  };
}

function roundRate(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

function buildVariantStats(variantKey, events, assignments, orders) {
  const assignedVisitors = new Set(
    assignments.filter((a) => a.variant === variantKey).map((a) => a.visitor_id)
  );
  const vEvents = events.filter((e) => e.variant === variantKey);

  const startedAttempts = new Set(
    vEvents.filter((e) => e.event_name === 'checkout_started' && e.checkout_attempt_id).map((e) => e.checkout_attempt_id)
  );
  const completedAttempts = new Set(
    vEvents.filter((e) => e.event_name === 'checkout_completed' && e.checkout_attempt_id).map((e) => e.checkout_attempt_id)
  );
  const abandonedAttempts = new Set(
    vEvents
      .filter(
        (e) =>
          e.event_name === 'checkout_abandoned' &&
          e.checkout_attempt_id &&
          !completedAttempts.has(e.checkout_attempt_id)
      )
      .map((e) => e.checkout_attempt_id)
  );

  const vOrders = orders.filter((o) => o.variant === variantKey);
  const totalRevenueCents = vOrders.reduce((sum, o) => sum + Number(o.total_cents || 0), 0);
  const completedVisitors = new Set(
    vEvents.filter((e) => e.event_name === 'checkout_completed').map((e) => e.visitor_id)
  );

  return {
    assigned_visitors: assignedVisitors.size,
    checkouts_started: startedAttempts.size,
    checkouts_completed: completedAttempts.size,
    checkouts_abandoned: abandonedAttempts.size,
    conversion_rate: roundRate(completedAttempts.size, startedAttempts.size),
    visitor_to_order_rate: roundRate(completedVisitors.size, assignedVisitors.size),
    abandonment_rate: roundRate(abandonedAttempts.size, startedAttempts.size),
    total_orders: vOrders.length,
    total_revenue_cents: totalRevenueCents,
    avg_order_value_cents: vOrders.length > 0 ? Math.round(totalRevenueCents / vOrders.length) : 0
  };
}

export function createAnalyticsService({ analyticsRepo, eventService, flagsmithEvaluator }) {
  return {
    async getOverview({ startDate, endDate, includeDemo = false } = {}) {
      if (eventService) {
        await eventService.reconcileStaleCheckouts(30);
      }

      const { startIso, endIso } = parseDateRange(startDate, endDate);
      const { events, assignments, orders, live_events_count, demo_events_count } =
        await analyticsRepo.getAnalyticsRecords({ startIso, endIso, includeDemo });

      const uniqueVisitors = new Set([
        ...events.map((e) => e.visitor_id),
        ...assignments.map((a) => a.visitor_id)
      ]);
      const productViewsCount = events.filter((e) => e.event_name === 'product_view').length;

      const checkoutA = buildVariantStats('checkout_a', events, assignments, orders);
      const checkoutB = buildVariantStats('checkout_b', events, assignments, orders);

      const checkoutsStarted = checkoutA.checkouts_started + checkoutB.checkouts_started;
      const checkoutsCompleted = checkoutA.checkouts_completed + checkoutB.checkouts_completed;
      const checkoutsAbandoned = checkoutA.checkouts_abandoned + checkoutB.checkouts_abandoned;
      const totalRevenueCents = orders.reduce((sum, o) => sum + Number(o.total_cents || 0), 0);

      return {
        total_visitors: uniqueVisitors.size,
        total_product_views: productViewsCount,
        checkouts_started: checkoutsStarted,
        checkouts_completed: checkoutsCompleted,
        checkouts_abandoned: checkoutsAbandoned,
        overall_conversion_rate: roundRate(checkoutsCompleted, checkoutsStarted),
        overall_abandonment_rate: roundRate(checkoutsAbandoned, checkoutsStarted),
        total_orders: orders.length,
        total_revenue_cents: totalRevenueCents,
        variants: {
          checkout_a: checkoutA,
          checkout_b: checkoutB
        },
        denominator_definitions: {
          checkout_conversion_rate: 'Completed checkout attempts / Started checkout attempts',
          visitor_to_order_rate: 'Unique visitors with a completed checkout / Assigned visitors',
          abandonment_rate: 'Abandoned checkout attempts (excluding completed) / Started checkout attempts'
        },
        data_scope: {
          include_demo: includeDemo,
          live_events_count,
          demo_events_count
        }
      };
    },

    async getFunnel({ startDate, endDate, includeDemo = false } = {}) {
      const { startIso, endIso } = parseDateRange(startDate, endDate);
      const { events } = await analyticsRepo.getAnalyticsRecords({ startIso, endIso, includeDemo });

      const summarizeFunnel = (variantKey) => {
        const vEvents = events.filter((e) => e.variant === variantKey);
        const countAttempts = (name) =>
          new Set(vEvents.filter((e) => e.event_name === name && e.checkout_attempt_id).map((e) => e.checkout_attempt_id)).size;

        const completedSet = new Set(
          vEvents.filter((e) => e.event_name === 'checkout_completed' && e.checkout_attempt_id).map((e) => e.checkout_attempt_id)
        );
        const abandonedCount = new Set(
          vEvents
            .filter((e) => e.event_name === 'checkout_abandoned' && e.checkout_attempt_id && !completedSet.has(e.checkout_attempt_id))
            .map((e) => e.checkout_attempt_id)
        ).size;

        return {
          checkout_started: countAttempts('checkout_started'),
          personal_details_completed: countAttempts('personal_details_completed'),
          delivery_details_completed: countAttempts('delivery_details_completed'),
          checkout_completed: completedSet.size,
          checkout_abandoned: abandonedCount
        };
      };

      return {
        checkout_a: summarizeFunnel('checkout_a'),
        checkout_b: summarizeFunnel('checkout_b')
      };
    },

    async getTrends({ startDate, endDate, includeDemo = false } = {}) {
      const { startIso, endIso } = parseDateRange(startDate, endDate);
      const { events } = await analyticsRepo.getAnalyticsRecords({ startIso, endIso, includeDemo });

      const byDate = new Map();
      const ensureDay = (dateKey) => {
        if (!byDate.has(dateKey)) {
          byDate.set(dateKey, {
            date: dateKey,
            visitorsSet: new Set(),
            checkout_a_completed: 0,
            checkout_b_completed: 0,
            checkout_a_abandoned: 0,
            checkout_b_abandoned: 0
          });
        }
        return byDate.get(dateKey);
      };

      const completedAttempts = new Set(
        events.filter((e) => e.event_name === 'checkout_completed' && e.checkout_attempt_id).map((e) => e.checkout_attempt_id)
      );

      for (const evt of events) {
        const dateKey = String(evt.created_at).slice(0, 10);
        const bucket = ensureDay(dateKey);
        bucket.visitorsSet.add(evt.visitor_id);

        if (evt.event_name === 'checkout_completed') {
          if (evt.variant === 'checkout_a') bucket.checkout_a_completed += 1;
          if (evt.variant === 'checkout_b') bucket.checkout_b_completed += 1;
        }
        if (evt.event_name === 'checkout_abandoned' && !completedAttempts.has(evt.checkout_attempt_id)) {
          if (evt.variant === 'checkout_a') bucket.checkout_a_abandoned += 1;
          if (evt.variant === 'checkout_b') bucket.checkout_b_abandoned += 1;
        }
      }

      return Array.from(byDate.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(({ visitorsSet, ...rest }) => ({
          ...rest,
          visitors: visitorsSet.size
        }));
    },

    async getOrders({ page = 1, limit = 20, variant = 'all', includeDemo = false, startDate, endDate } = {}) {
      const { startIso, endIso } = parseDateRange(startDate, endDate);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
      return analyticsRepo.getOrders({
        page: safePage,
        limit: safeLimit,
        variant,
        includeDemo,
        startIso,
        endIso
      });
    },

    async getExperimentsStatus() {
      const experiment = await analyticsRepo.getExperimentSummary();
      const flagsmithStatus = flagsmithEvaluator ? await flagsmithEvaluator.checkHealth() : 'unknown';
      return {
        experiment,
        flagsmith_status: flagsmithStatus
      };
    }
  };
}
