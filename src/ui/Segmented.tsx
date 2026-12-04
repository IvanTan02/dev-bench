import { cx } from './cx';

export interface SegmentedProps<T extends string> {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  label: string;
  size?: 'md' | 'sm';
}

/** Segmented control (view switches, modes). Arrow keys move between options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = 'md',
}: SegmentedProps<T>) {
  const move = (dir: number) => {
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + dir + options.length) % options.length];
    if (next) onChange(next.value);
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'inline-flex items-center rounded-control border border-border bg-surface-2 p-0.5',
        size === 'md' ? 'h-8' : 'h-7',
      )}
      onKeyDown={(e) => {
        const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (delta) {
          e.preventDefault();
          move(delta);
        }
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-full items-center rounded-[6px] font-medium transition-colors duration-150',
              size === 'md' ? 'px-3 text-[12.5px]' : 'px-2.5 text-[12px]',
              on
                ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--border-strong)]'
                : 'text-muted hover:text-fg',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
