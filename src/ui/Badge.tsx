import type { ReactNode } from 'react';
import { cx } from './cx';

type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'accent';

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  success: 'bg-success-subtle text-success',
  danger: 'bg-danger-subtle text-danger',
  warning: 'bg-warning-subtle text-warning',
  accent: 'bg-accent-subtle text-accent-text',
};

/** Status / enum badge. Only for meaning, never decoration. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex h-[22px] items-center gap-1 rounded-badge px-2 text-[12px] font-medium whitespace-nowrap',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-badge border border-border bg-surface px-1.5 font-sans text-[11px] leading-none font-medium text-muted">
      {children}
    </kbd>
  );
}
