import { useEffect, useState } from 'react';

type ExtensionStatus = 'checking' | 'available' | 'unavailable';

const PING_TIMEOUT_MS = 400; // generous but fast enough not to stall UI

const uuid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
};

export function useExtensionAvailability(): ExtensionStatus {
  const [status, setStatus] = useState<ExtensionStatus>('checking');

  useEffect(() => {
    let settled = false;
    let timeoutId: any;
    let activeHandler: ((event: MessageEvent) => void) | null = null;

    const ping = () => {
      const requestId = uuid();
      
      // Clean up previous event listener if we re-ping
      if (activeHandler) {
        window.removeEventListener('message', activeHandler);
        clearTimeout(timeoutId);
      }

      const handleMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.source !== window) return;
        if (event.data?.type !== 'ATLAS_EXTENSION_PONG') return;
        if (event.data?.requestId !== requestId) return;
        
        settled = true;
        setStatus('available');
        clearTimeout(timeoutId);
        window.removeEventListener('message', handleMessage);
        activeHandler = null;
      };

      activeHandler = handleMessage;
      window.addEventListener('message', handleMessage);
      
      // Send ping message
      window.postMessage({ type: 'ATLAS_EXTENSION_PING', requestId }, window.location.origin);

      timeoutId = setTimeout(() => {
        if (!settled) {
          setStatus('unavailable');
          if (activeHandler) {
            window.removeEventListener('message', activeHandler);
            activeHandler = null;
          }
        }
      }, PING_TIMEOUT_MS);
    };

    // Initial ping
    ping();

    // Re-ping on visibilitychange to mitigate race conditions
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !settled) {
        ping();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearTimeout(timeoutId);
      if (activeHandler) {
        window.removeEventListener('message', activeHandler);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return status;
}
