import { useRef, useState, type ReactNode } from 'react';
import { CopyButton } from './CopyButton';
import { createDomFindTarget, useFindTargets } from './find';

export interface ValueItem {
  label: string;
  value: string;
  /** Shown after the label, e.g. a badge. */
  tag?: ReactNode;
}

/**
 * Labelled values in a responsive grid (no card per value), each with a copy button.
 * Registered with ⌘F.
 */
export function ValueGrid({
  items,
  label,
  minColumnWidth = 280,
}: {
  items: readonly ValueItem[];
  label: string;
  minColumnWidth?: number;
}) {
  const root = useRef<HTMLDListElement>(null);
  // The getter runs only when find searches (outside render), so reading the ref is safe.
  // eslint-disable-next-line react-hooks/refs
  const [target] = useState(() => createDomFindTarget(() => root.current));
  useFindTargets([target]);

  return (
    <dl
      ref={root}
      aria-label={label}
      className="selectable m-0 -mx-3 grid gap-x-4 gap-y-1"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(min(${minColumnWidth}px, 100%), 1fr))`,
      }}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="group flex min-w-0 items-start gap-2 rounded-control px-3 py-2.5 transition-colors duration-150 hover:bg-surface-2"
        >
          <div className="min-w-0 flex-1">
            <dt className="flex items-center gap-2 text-[12px] leading-5 font-medium text-muted">
              {item.label}
              {item.tag}
            </dt>
            <dd className="m-0 mt-0.5 font-mono text-[13px] leading-5 [overflow-wrap:anywhere] text-fg tabular-nums">
              {item.value}
            </dd>
          </div>
          <div className="opacity-60 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
            <CopyButton
              text={item.value}
              label={`Copy ${item.label}`}
              toast={`Copied ${item.label}`}
            />
          </div>
        </div>
      ))}
    </dl>
  );
}
