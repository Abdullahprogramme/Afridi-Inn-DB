'use client';

import { useEffect, useRef } from 'react';

/**
 * Runs a callback immediately (optional) and on a fixed interval
 * ONLY while the browser tab is visible, pausing when hidden and
 * re-syncing immediately when the tab becomes visible again.
 */
export function usePolling(
  callback: () => void | Promise<void>,
  intervalMs = 5000,
  enabled = true
) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      void savedCallback.current();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void savedCallback.current();
      }
    };

    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [intervalMs, enabled]);
}
