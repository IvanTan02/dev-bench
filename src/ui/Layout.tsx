import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';

/** The single surface a tool works in, split by hairlines (no card per pane). */
export function Workspace({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        'mx-6 mb-4 flex min-h-0 flex-1 flex-col overflow-auto rounded-panel border border-border bg-surface [&>*+*]:border-t [&>*+*]:border-border',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Two panes side by side; stacks when the tool area is under 960 px wide. */
export function SplitPane({
  left,
  right,
  single = false,
  className,
}: {
  left: ReactNode;
  right: ReactNode;
  /** Right pane takes the full width (hide the left one with the `hidden` attribute). */
  single?: boolean;
  className?: string;
}) {
  return (
    <div className={cx('split min-h-0 flex-1', single && 'split-single', className)}>
      {left}
      {right}
    </div>
  );
}

export function Pane({ children, className, ...rest }: ComponentProps<'section'>) {
  return (
    <section className={cx('flex min-h-0 min-w-0 flex-col', className)} {...rest}>
      {children}
    </section>
  );
}

export function PaneHeader({
  title,
  sub,
  actions,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-2.5 py-1.5 pr-3 pl-5">
      <h2 className="m-0 font-display text-[13.5px] font-semibold tracking-[-0.01em]">{title}</h2>
      {sub && <span className="text-[12.5px] text-muted">{sub}</span>}
      {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
    </div>
  );
}

export function PaneBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('px-5 pt-1 pb-5', className)}>{children}</div>;
}

/** Muted status line at the bottom of a tool. */
export function StatusBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-8 shrink-0 items-center gap-5 overflow-hidden border-t border-border bg-sidebar px-6 text-[12px] whitespace-nowrap text-muted">
      {children}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="px-5 py-10 text-center text-muted">{children}</div>;
}
