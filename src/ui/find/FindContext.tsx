import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import type { FindTarget } from './types';

export class FindRegistry {
  private targets: FindTarget[] = [];
  private listeners = new Set<() => void>();
  private version = 0;
  private override: (() => void) | null = null;

  /** Lets a tool handle ⌘F itself (e.g. focus its own search box). Returns an undo. */
  setOverride(fn: () => void) {
    this.override = fn;
    return () => {
      if (this.override === fn) this.override = null;
    };
  }
  /** The tool's ⌘F handler, if it has one right now. */
  getOverride() {
    return this.override;
  }

  add(t: FindTarget) {
    this.targets = [...this.targets, t];
    this.emit();
    return () => {
      this.targets = this.targets.filter((x) => x !== t);
      t.clear();
      this.emit();
    };
  }
  list() {
    return this.targets;
  }
  /** Content in some target changed; the find bar should search again. */
  emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getVersion = () => this.version;
}

export const FindContext = createContext<FindRegistry | null>(null);

/** Registers searchable panes for app-wide ⌘F. Pass stable targets (create them once). */
export function useFindTargets(targets: Array<FindTarget | null | undefined>) {
  const registry = useContext(FindContext);
  useEffect(() => {
    if (!registry) return;
    const live = targets.filter((t): t is FindTarget => !!t);
    const offs = live.map((t) => registry.add(t));
    const subs = live.map((t) => t.subscribe?.(() => registry.emit()));
    return () => {
      subs.forEach((s) => s?.());
      offs.forEach((o) => o());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-register only when the targets change
  }, [registry, ...targets]);
}

/** Re-renders when targets are added, removed or change content. */
export function useFindVersion(registry: FindRegistry) {
  return useSyncExternalStore(registry.subscribe, registry.getVersion);
}

/**
 * While `active`, ⌘F (and "Find in tool") calls `onFind` instead of opening the find bar.
 * For views with their own search box, like the JSON table.
 */
export function useFindOverride(active: boolean, onFind: () => void) {
  const registry = useContext(FindContext);
  const latest = useRef(onFind);
  useEffect(() => {
    latest.current = onFind;
  });
  useEffect(() => {
    if (!registry || !active) return;
    return registry.setOverride(() => latest.current());
  }, [registry, active]);
}
