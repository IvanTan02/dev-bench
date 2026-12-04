/**
 * Versioned localStorage keys.
 *   tool state: devbench:tool:<toolId>:v<version>:<key>
 *   app state:  devbench:app:v1:<key>
 * Bump a tool's version when its stored shape changes; old keys are then ignored.
 */
export const STORAGE_PREFIX = 'devbench:';

export const toolKey = (toolId: string, key: string, version = 1) =>
  `${STORAGE_PREFIX}tool:${toolId}:v${version}:${key}`;

export const appKey = (key: string) => `${STORAGE_PREFIX}app:v1:${key}`;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length: number;
  key(index: number): string | null;
}

const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
  get length() {
    return memory.size;
  },
  key: (i) => [...memory.keys()][i] ?? null,
};

/** localStorage when available, otherwise an in-memory store (tests, locked-down WebViews). */
export function defaultStore(): KeyValueStore {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Access can throw when storage is disabled.
  }
  return memoryStore;
}

export function readJSON<T>(store: KeyValueStore, key: string, fallback: T): T {
  try {
    const raw = store.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

let suspended = false;
/** Stops all further writes (used right before reloading after Clear saved data). */
export function suspendWrites() {
  suspended = true;
}

/** Returns false when the value could not be saved (quota exceeded, storage disabled, suspended). */
export function writeJSON(store: KeyValueStore, key: string, value: unknown): boolean {
  if (suspended) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Removes every DevBench key (Settings → Clear saved data). Returns how many were removed. */
export function clearAll(store: KeyValueStore, keep: string[] = []): number {
  const doomed: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith(STORAGE_PREFIX) && !keep.includes(k)) doomed.push(k);
  }
  doomed.forEach((k) => store.removeItem(k));
  return doomed.length;
}
