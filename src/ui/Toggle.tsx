import { useId } from 'react';
import { cx } from './cx';

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="inline-flex items-center gap-2.5 text-[13px] whitespace-nowrap">
      {label}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-5 w-[34px] shrink-0 rounded-full transition-colors duration-150',
          checked ? 'bg-accent-solid' : 'bg-border-strong',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-[left] duration-150',
            checked ? 'left-4' : 'left-0.5',
          )}
        />
      </button>
    </label>
  );
}
