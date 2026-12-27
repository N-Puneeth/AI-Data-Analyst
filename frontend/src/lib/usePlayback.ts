import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const TICK = 50;
const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(listener: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/**
 * A clock for one animation. It starts once, when the element is on screen, and stops at the end.
 * People who prefer reduced motion get the end of the animation at once.
 */
export function usePlayback<T extends Element>(end: number) {
  const isStill = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
  const ref = useRef<T>(null);
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const isDone = isStill || time >= end;

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsPlaying(true);
      observer.disconnect();
    }, { threshold: 0.25 });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isPlaying || isDone) return;
    const timer = setInterval(() => setTime((now) => now + TICK), TICK);
    return () => clearInterval(timer);
  }, [isPlaying, isDone]);

  return {
    ref,
    time: isStill ? end : time,
    isStill,
    isDone,
    isPlaying: isPlaying && !isDone,
    toggle: () => setIsPlaying(!isPlaying),
    replay: () => { setTime(0); setIsPlaying(true); },
  };
}
