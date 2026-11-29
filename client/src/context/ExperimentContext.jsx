import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createFlagsmithInstance } from 'flagsmith';
import { FlagsmithProvider } from 'flagsmith/react';
import { clientEnv } from '../config/env.js';
import { getOrCreateSessionId, getOrCreateVisitorId } from '../utils/identity.js';
import {
  assignExperimentVariant,
  computeLocalFallbackVariant,
  getCachedAssignment,
  setCachedAssignment
} from '../services/experimentService.js';

const ExperimentContext = createContext(null);

export function ExperimentProvider({ children, initialVariantOverride = null }) {
  const [visitorId] = useState(() => getOrCreateVisitorId());
  const [sessionId] = useState(() => getOrCreateSessionId());
  const flagsmithRef = useRef(null);

  if (!flagsmithRef.current) {
    flagsmithRef.current = createFlagsmithInstance();
  }

  const cached = getCachedAssignment(visitorId);
  const [variant, setVariant] = useState(
    initialVariantOverride || cached?.variant || computeLocalFallbackVariant(visitorId)
  );
  const [assignmentSource, setAssignmentSource] = useState(
    initialVariantOverride ? 'override' : cached?.assignment_source || 'local_fallback'
  );
  const [loading, setLoading] = useState(!initialVariantOverride);

  useEffect(() => {
    if (initialVariantOverride) {
      setVariant(initialVariantOverride);
      setAssignmentSource('override');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    assignExperimentVariant(visitorId, 'checkout_experience')
      .then((data) => {
        if (!cancelled && data?.variant) {
          setVariant(data.variant);
          setAssignmentSource(data.assignment_source || 'flagsmith');
        }
      })
      .catch(() => {
        if (!cancelled) {
          const fallbackVariant = cached?.variant || computeLocalFallbackVariant(visitorId);
          setVariant(fallbackVariant);
          setAssignmentSource('local_fallback');
          setCachedAssignment({
            visitor_id: visitorId,
            experiment_key: 'checkout_experience',
            variant: fallbackVariant,
            assignment_source: 'local_fallback'
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visitorId, initialVariantOverride]);

  const flagsmithOptions = useMemo(
    () => ({
      environmentID: clientEnv.hasFlagsmithClient ? clientEnv.flagsmithClientKey : 'offline-fallback-env',
      api: clientEnv.flagsmithApiUrl,
      identity: visitorId,
      preventFetch: !clientEnv.hasFlagsmithClient,
      defaultFlags: {
        checkout_experience: {
          enabled: true,
          value: variant
        }
      }
    }),
    [visitorId, variant]
  );

  const value = useMemo(
    () => ({
      visitorId,
      sessionId,
      experimentKey: 'checkout_experience',
      variant,
      assignmentSource,
      loading
    }),
    [visitorId, sessionId, variant, assignmentSource, loading]
  );

  return (
    <FlagsmithProvider flagsmith={flagsmithRef.current} options={flagsmithOptions}>
      <ExperimentContext.Provider value={value}>{children}</ExperimentContext.Provider>
    </FlagsmithProvider>
  );
}

export function useExperiment() {
  const ctx = useContext(ExperimentContext);
  if (!ctx) throw new Error('useExperiment must be used within ExperimentProvider');
  return ctx;
}
