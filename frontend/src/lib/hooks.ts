import { useEffect, useState, useSyncExternalStore } from 'react';

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · DataPilot AI` : 'DataPilot AI';
  }, [title]);
}

/** True when something has been pending for longer than the delay. */
export function useIsSlow(pending: boolean, delay = 5000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), delay);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending, delay]);
  return slow;
}

function subscribeToConnection(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeToConnection, () => navigator.onLine);
}
