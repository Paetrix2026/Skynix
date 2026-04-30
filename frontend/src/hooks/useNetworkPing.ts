'use client';

import { useEffect, useState } from 'react';

const PING_INTERVAL_MS = 3_000;
const POOR_CONNECTION_THRESHOLD_MS = 200;
const PING_RESOURCE = '/';

export type NetworkPingState = {
  ping: number;
  isPoorConnection: boolean;
  isOffline: boolean;
};

export function useNetworkPing(): NetworkPingState {
  const [ping, setPing] = useState(0);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let isRequestInFlight = false;
    let activeController: AbortController | null = null;

    const syncOnlineStatus = () => {
      if (!isMounted) {
        return;
      }

      setIsOffline(!navigator.onLine);
    };

    const measurePing = async () => {
      syncOnlineStatus();

      if (!navigator.onLine || isRequestInFlight) {
        return;
      }

      isRequestInFlight = true;
      activeController?.abort();

      const controller = new AbortController();
      activeController = controller;
      const startedAt = Date.now();

      try {
        await fetch(`${PING_RESOURCE}?ping=${startedAt}`, {
          method: 'HEAD',
          cache: 'no-cache',
          signal: controller.signal,
        });

        if (!isMounted || controller.signal.aborted) {
          return;
        }

        setPing(Date.now() - startedAt);
      } catch {
        if (!isMounted || controller.signal.aborted) {
          return;
        }

        setIsOffline(!navigator.onLine);
      } finally {
        if (activeController === controller) {
          activeController = null;
        }

        isRequestInFlight = false;
      }
    };

    syncOnlineStatus();
    void measurePing();

    const intervalId = window.setInterval(() => {
      void measurePing();
    }, PING_INTERVAL_MS);

    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);

    return () => {
      isMounted = false;
      activeController?.abort();
      window.clearInterval(intervalId);
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  return {
    ping,
    isOffline,
    isPoorConnection: isOffline || ping > POOR_CONNECTION_THRESHOLD_MS,
  };
}

export default useNetworkPing;
