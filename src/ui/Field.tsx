import { useId, type ReactNode } from 'react';
import { cx } from './cx';

/** Label + control + optional hint/error, wired up for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
  }) => ReactNode;
}) {
  const id = useId();
  const descId = hint || error ? `${id}-desc` : undefined;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium text-muted">
        {label}
      </label>
      {children({ id, 'aria-describedby': descId, 'aria-invalid': error ? true : undefined })}
      {(error || hint) && (
        <p id={descId} className={cx('m-0 text-[12px]', error ? 'text-danger' : 'text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  'h-8 w-full rounded-control border border-border-input bg-surface px-2.5 text-[13.5px] text-fg outline-none placeholder:text-subtle focus:border-accent focus:shadow-[0_0_0_3px_var(--ring-soft)] aria-invalid:border-danger';
