import { useEffect, useRef } from 'react';
import { hasMod } from '@/lib/platform';

export interface ShortcutHandlers {
  palette: () => void;
  find: () => void;
  findNext: (backwards: boolean) => void;
  settings: () => void;
  pinned: (n: number) => void;
}

/**
 * App-wide shortcuts: ⌘K palette · ⌘F find · ⌘G / ⇧⌘G next/prev · ⌘, settings · ⌘1–9 pinned.
 * Ctrl+letter is never bound on macOS: text fields use it for cursor movement.
 */
export function useShortcuts(handlers: ShortcutHandlers) {
  const h = useRef(handlers);
  useEffect(() => {
    h.current = handlers;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!hasMod(e) || e.altKey) return;
      const k = e.key.toLowerCase();
      let handled = true;
      if (k === 'k' && !e.shiftKey) h.current.palette();
      else if (k === 'f' && !e.shiftKey) h.current.find();
      else if (k === 'g') h.current.findNext(e.shiftKey);
      else if (k === ',') h.current.settings();
      else if (/^[1-9]$/.test(k) && !e.shiftKey) h.current.pinned(Number(k));
      else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
