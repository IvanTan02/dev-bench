import { useEffect, useRef, useState } from 'react';
import type { Result } from '@/lib/result';
import { analyze, type Analysis, type Indent } from './logic';
import type { AnalyzeRequest } from './worker';

/** Inputs up to this size are parsed on the main thread (instant); larger ones in a worker. */
const WORKER_THRESHOLD = 256 * 1024;

interface Done {
  input: string;
  indent: Indent;
  sortKeys: boolean;
  result: Result<Analysis> | null;
}

const run = (input: string, indent: Indent, sortKeys: boolean): Done => ({
  input,
  indent,
  sortKeys,
  result: input.trim() ? analyze(input, indent, sortKeys) : null,
});

/**
 * Parses and formats `input`, debounced ~150 ms. Big inputs go to a Web Worker so the UI stays
 * responsive; if workers aren't available (or fail), everything runs inline.
 * `busy` is true while the shown result is for older input.
 */
export function useAnalysis(input: string, indent: Indent, sortKeys: boolean) {
  const [done, setDone] = useState<Done>(() => run(input, indent, sortKeys));
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    const id = ++latest.current;
    const t = setTimeout(() => {
      const big = input.length > WORKER_THRESHOLD && typeof Worker !== 'undefined';
      if (!big) return setDone(run(input, indent, sortKeys));
      worker.current ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      const w = worker.current;
      w.onmessage = (e: MessageEvent<{ id: number; result: Result<Analysis> }>) => {
        if (e.data.id === latest.current)
          setDone({ input, indent, sortKeys, result: e.data.result });
      };
      // Fall back to the main thread rather than showing nothing.
      w.onerror = () => {
        if (id === latest.current) setDone(run(input, indent, sortKeys));
      };
      w.postMessage({ id, input, indent, sortKeys } satisfies AnalyzeRequest);
    }, 150);
    return () => clearTimeout(t);
  }, [input, indent, sortKeys]);

  const busy = done.input !== input || done.indent !== indent || done.sortKeys !== sortKeys;
  return { result: done.result, busy };
}
