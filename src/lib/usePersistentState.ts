import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { appKey, defaultStore, readJSON, toolKey, writeJSON } from './storage';

type SetState<T> = (next: T | ((prev: T) => T)) => void;

function usePersistentKey<T>(key: string, defaultValue: T, delayMs: number): [T, SetState<T>] {
  const [value, setValue] = useState<T>(() => readJSON(defaultStore(), key, defaultValue));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => writeJSON(defaultStore(), key, value), delayMs);
  }, [key, value, delayMs]);

  // Flush the pending write when the tool unmounts or the window closes.
  useEffect(() => {
    const flush = () => {
      clearTimeout(timer.current);
      writeJSON(defaultStore(), key, latest.current);
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [key]);

  const set = useCallback<SetState<T>>((next) => setValue(next), []);
  return [value, set];
}

/**
 * Per-tool state that survives relaunch (versioned localStorage key).
 * Never use this for secrets (hard rule 7): keep JWT keys, passwords etc. in plain useState.
 */
export function usePersistentState<T>(
  toolId: string,
  key: string,
  defaultValue: T,
  options: { version?: number; delayMs?: number } = {},
): [T, SetState<T>] {
  return usePersistentKey(
    toolKey(toolId, key, options.version ?? 1),
    defaultValue,
    options.delayMs ?? 250,
  );
}

/*
 * App-level preferences (theme, pinned tools, last tool) are shared by many components,
 * so they live in one store per key and every hook instance sees the same value.
 */
const appCache = new Map<string, unknown>();
const appListeners = new Map<string, Set<() => void>>();

function readApp<T>(key: string, fallback: T): T {
  if (!appCache.has(key)) appCache.set(key, readJSON(defaultStore(), appKey(key), fallback));
  return appCache.get(key) as T;
}

/** Drops cached app values so they are re-read from storage (after Clear saved data). */
export function resetAppState() {
  appCache.clear();
  appListeners.forEach((ls) => ls.forEach((l) => l()));
}

export function useAppState<T>(key: string, defaultValue: T): [T, SetState<T>] {
  const subscribe = useCallback(
    (l: () => void) => {
      const set = appListeners.get(key) ?? new Set();
      set.add(l);
      appListeners.set(key, set);
      return () => void set.delete(l);
    },
    [key],
  );
  // defaultValue is only used on first read; callers pass literals.
  const value = useSyncExternalStore(subscribe, () => readApp(key, defaultValue));
  const set = useCallback<SetState<T>>(
    (next) => {
      const prev = readApp(key, defaultValue);
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      appCache.set(key, v);
      writeJSON(defaultStore(), appKey(key), v);
      appListeners.get(key)?.forEach((l) => l());
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultValue is a first-read fallback
    [key],
  );
  return [value, set];
}
