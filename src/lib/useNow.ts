import { useEffect, useState } from 'react';

/** Current time in ms, refreshed every `intervalMs`. Keeps `Date.now()` out of tool logic. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
