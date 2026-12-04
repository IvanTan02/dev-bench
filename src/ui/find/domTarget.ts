import { findAll } from './matches';
import type { FindTarget } from './types';

/*
 * DOM find target using the CSS Custom Highlight API: no DOM mutation, works on any rendered text
 * (tables, <pre> output). All targets share two Highlight objects, styled in styles.css.
 * Very long, virtualized content should use its own target (see Editor).
 */
type HighlightLike = { add(r: Range): void; delete(r: Range): boolean; clear(): void };
type HighlightRegistry = { set(name: string, h: unknown): void };

function highlights(): { all: HighlightLike; current: HighlightLike } | null {
  const reg = (globalThis.CSS as unknown as { highlights?: HighlightRegistry } | undefined)
    ?.highlights;
  const Ctor = (globalThis as unknown as { Highlight?: new () => HighlightLike }).Highlight;
  if (!reg || !Ctor) return null;
  const g = globalThis as unknown as {
    __devbenchHL?: { all: HighlightLike; current: HighlightLike };
  };
  if (!g.__devbenchHL) {
    g.__devbenchHL = { all: new Ctor(), current: new Ctor() };
    reg.set('devbench-find', g.__devbenchHL.all);
    reg.set('devbench-find-current', g.__devbenchHL.current);
  }
  return g.__devbenchHL;
}

export function createDomFindTarget(getRoot: () => HTMLElement | null): FindTarget {
  let ranges: Range[] = [];
  let current: Range | null = null;

  const clear = () => {
    const hl = highlights();
    ranges.forEach((r) => hl?.all.delete(r));
    if (current) hl?.current.delete(current);
    ranges = [];
    current = null;
  };

  return {
    search(query) {
      clear();
      const root = getRoot();
      const hl = highlights();
      if (!root || !query) return 0;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.nodeValue ?? '';
        for (const i of findAll(text, query)) {
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + query.length);
          ranges.push(r);
          hl?.all.add(r);
        }
      }
      return ranges.length;
    },
    select(index) {
      const hl = highlights();
      if (current) hl?.current.delete(current);
      current = ranges[index] ?? null;
      if (!current) return;
      hl?.current.add(current);
      const el = current.startContainer.parentElement;
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    clear,
    subscribe(onChange) {
      const root = getRoot();
      if (!root) return () => {};
      const mo = new MutationObserver(onChange);
      mo.observe(root, { childList: true, subtree: true, characterData: true });
      return () => mo.disconnect();
    },
  };
}
