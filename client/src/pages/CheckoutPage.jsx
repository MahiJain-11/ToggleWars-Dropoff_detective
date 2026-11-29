import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useExperiment } from '../context/ExperimentContext.jsx';
import { generateUuid } from '../utils/identity.js';
import { submitDemoOrder } from '../services/orderService.js';
import { sendAbandonmentBeacon, trackEvent } from '../services/analyticsService.js';
import { CheckoutA } from './CheckoutA.jsx';
import { CheckoutB } from './CheckoutB.jsx';

export function CheckoutPage() {
  const { items, summary, clearCart } = useCart();
  const { visitorId, sessionId, experimentKey, variant, loading: expLoading } = useExperiment();
  const navigate = useNavigate();

  const [checkoutAttemptId] = useState(() => generateUuid());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const completedRef = useRef(false);
  const startedRef = useRef(false);

  // Fire experiment_exposed and checkout_started once cart + assignment are ready
  useEffect(() => {
    if (expLoading || items.length === 0 || startedRef.current) return;
    startedRef.current = true;

    trackEvent({
      idempotency_key: `experiment_exposed:${checkoutAttemptId}`,
      event_name: 'experiment_exposed',
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: checkoutAttemptId,
      experiment_key: experimentKey,
      variant,
      page_path: '/checkout'
    });

    trackEvent({
      idempotency_key: `checkout_started:${checkoutAttemptId}`,
      event_name: 'checkout_started',
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: checkoutAttemptId,
      experiment_key: experimentKey,
      variant,
      page_path: '/checkout',
      metadata: {
        item_count: summary.item_count,
        cart_value_cents: summary.total_cents
      }
    });
  }, [expLoading, items.length, checkoutAttemptId, visitorId, sessionId, experimentKey, variant, summary.item_count, summary.total_cents]);

  // Track abandonment on tab close / page hide / navigation away if not completed
  useEffect(() => {
    if (items.length === 0) return;

    let isRealMount = false;
    const mountTimer = window.setTimeout(() => {
      isRealMount = true;
    }, 0);

    const emitAbandonment = (reason) => {
      if (!isRealMount || completedRef.current || !startedRef.current) return;
      sendAbandonmentBeacon({
        idempotency_key: `checkout_abandoned:${checkoutAttemptId}`,
        event_name: 'checkout_abandoned',
        visitor_id: visitorId,
        session_id: sessionId,
        checkout_attempt_id: checkoutAttemptId,
        experiment_key: experimentKey,
        variant,
        page_path: '/checkout',
        metadata: { reason }
      });
    };

    const handlePageHide = () => emitAbandonment('pagehide');
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        emitAbandonment('visibility_hidden');
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(mountTimer);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      emitAbandonment('route_leave');
    };
  }, [items.length, checkoutAttemptId, visitorId, sessionId, experimentKey, variant]);

  if (items.length === 0) {
    return (
      <div className="container">
        <div className="card card-padded" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <h1>Your Cart is Empty</h1>
          <p style={{ color: 'var(--color-ink-muted)' }}>Add at least one item before checking out.</p>
          <Link to="/products" className="btn btn-primary">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  if (expLoading) {
    return (
      <div className="container">
        <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          Preparing your checkout experience...
        </div>
      </div>
    );
  }

  const handleStepCompleted = (eventName, metadata = {}) => {
    trackEvent({
      idempotency_key: `${eventName}:${checkoutAttemptId}`,
      event_name: eventName,
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: checkoutAttemptId,
      experiment_key: experimentKey,
      variant,
      page_path: '/checkout',
      metadata
    });
  };

  const handleSubmitOrder = async (customer) => {
    setSubmitting(true);
    setSubmitError('');

    try {
      const order = await submitDemoOrder({
        checkout_attempt_id: checkoutAttemptId,
        visitor_id: visitorId,
        session_id: sessionId,
        variant,
        customer,
        items: items.map((item) => ({
          product_id: item.id,
          quantity: item.quantity
        }))
      });

      completedRef.current = true;
      const orderedItems = [...items];
      clearCart();
      navigate('/order-success', {
        state: { order, items: orderedItems }
      });
    } catch (err) {
      setSubmitError(err.message || 'Unable to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      {variant === 'checkout_b' ? (
        <CheckoutB
          items={items}
          summary={summary}
          onSubmitOrder={handleSubmitOrder}
          onStepCompleted={handleStepCompleted}
          submitting={submitting}
          submitError={submitError}
        />
      ) : (
        <CheckoutA
          items={items}
          summary={summary}
          onSubmitOrder={handleSubmitOrder}
          onStepCompleted={handleStepCompleted}
          submitting={submitting}
          submitError={submitError}
        />
      )}
    </div>
  );
}
