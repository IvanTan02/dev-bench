import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { addDays, addMonths, monthGrid, sameDay, toUtcDate, type YMD } from '@/lib/calendar';
import { Button, IconButton } from './Button';
import { cx } from './cx';

export interface WallTime extends YMD {
  hour: number;
  minute: number;
  second: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** First day of the week for the user's locale (1 = Monday … 7 = Sunday), Sunday if unknown. */
function weekStart(): number {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & {
      weekInfo?: { firstDay: number };
      getWeekInfo?: () => { firstDay: number };
    };
    const first = loc.getWeekInfo?.().firstDay ?? loc.weekInfo?.firstDay ?? 7;
    return first % 7;
  } catch {
    return 0;
  }
}
const WEEK_START = weekStart();
const MONTH_FMT = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const DAY_FMT = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' });
const WEEKDAY_NAMES = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' }).format(
    toUtcDate({ year: 2023, month: 1, day: 1 + ((WEEK_START + i) % 7) }), // 2023-01-01: a Sunday
  ),
);

function TimeField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (text: string) => {
    const n = Number(text);
    if (text !== '' && Number.isInteger(n)) onChange(Math.min(max, Math.max(0, n)));
    setDraft(null);
  };
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      maxLength={2}
      value={draft ?? pad(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value.replace(/\D/g, '');
        setDraft(text);
        if (text.length === 2) commit(text);
      }}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (value + (e.key === 'ArrowUp' ? 1 : -1) + max + 1) % (max + 1);
          onChange(next);
        }
        if (e.key === 'Enter') commit(e.currentTarget.value);
      }}
      className="h-full w-6 rounded-[4px] bg-transparent text-center font-mono text-[13px] text-fg tabular-nums outline-none focus:bg-accent-subtle focus:text-accent-text"
    />
  );
}

/**
 * Calendar + time popover. Works on wall-clock time; the caller decides the time zone.
 * Keyboard: arrows move by day/week, PageUp/PageDown by month, Enter picks, Esc closes.
 */
export function DateTimePicker({
  value,
  onChange,
  today,
  label = 'Pick date',
  compact = false,
  className,
}: {
  value: WallTime | null;
  onChange: (value: WallTime) => void;
  /** Today's date in the caller's time zone (marks the day and powers "Today"). */
  today: YMD;
  label?: string;
  /** Icon-only trigger, e.g. inside a date text field. */
  compact?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<YMD>(value ?? today);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const time = value ?? { hour: 0, minute: 0, second: 0 };

  // Close on a click outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Keep keyboard focus on the focused day while navigating the grid.
  useEffect(() => {
    if (!open) return;
    const el = grid.current?.querySelector<HTMLButtonElement>('[data-focus="true"]');
    if (el && grid.current?.contains(document.activeElement)) el.focus();
  }, [open, focus]);

  const toggle = () => {
    if (!open) setFocus(value ?? today);
    setOpen((o) => !o);
  };

  const pick = (d: YMD) => {
    setFocus(d);
    onChange({ ...d, hour: time.hour, minute: time.minute, second: time.second });
  };
  const setTime = (patch: Partial<Pick<WallTime, 'hour' | 'minute' | 'second'>>) =>
    onChange({ ...(value ?? { ...today, ...time }), ...patch });

  const onGridKey = (e: KeyboardEvent) => {
    const moves: Record<string, () => YMD> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, -1),
      PageDown: () => addMonths(focus, 1),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      setFocus(move());
    }
  };

  const cells = monthGrid(focus.year, focus.month, WEEK_START);
  const monthLabel = MONTH_FMT.format(toUtcDate({ ...focus, day: 1 }));
  const dayLabel = (d: YMD) => DAY_FMT.format(toUtcDate(d));

  return (
    <div ref={root} className={cx('relative', className)}>
      {compact ? (
        <button
          type="button"
          aria-label={label}
          title={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          onClick={toggle}
          className="inline-flex size-8 items-center justify-center rounded-control text-muted transition-colors duration-150 hover:bg-fg/8 hover:text-fg aria-expanded:bg-fg/8 aria-expanded:text-fg"
        >
          <CalendarDays size={16} strokeWidth={1.5} aria-hidden />
        </button>
      ) : (
        <Button
          icon={CalendarDays}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          onClick={toggle}
          className="h-10 w-full justify-center"
        >
          {label}
        </Button>
      )}

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Choose date and time"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className="absolute top-full right-0 z-30 mt-2 w-[300px] rounded-panel border border-border-strong bg-surface p-3 shadow-popover"
        >
          <div className="mb-2 flex items-center gap-1">
            <span className="flex-1 pl-2 font-display text-[13.5px] font-semibold">
              {monthLabel}
            </span>
            <Button variant="ghost" size="sm" onClick={() => pick(today)}>
              Today
            </Button>
            <IconButton
              icon={ChevronLeft}
              label="Previous month"
              onClick={() => setFocus((f) => addMonths(f, -1))}
            />
            <IconButton
              icon={ChevronRight}
              label="Next month"
              onClick={() => setFocus((f) => addMonths(f, 1))}
            />
          </div>

          <div className="grid grid-cols-7 text-center text-[11.5px] font-medium text-subtle">
            {WEEKDAY_NAMES.map((w, i) => (
              <span key={i} className="py-1" aria-hidden>
                {w}
              </span>
            ))}
          </div>
          <div ref={grid} role="grid" onKeyDown={onGridKey} className="grid grid-cols-7 gap-0.5">
            {cells.map((c) => {
              const selected = sameDay(c, value);
              const isFocus = sameDay(c, focus);
              const isToday = sameDay(c, today);
              return (
                <button
                  key={`${c.year}-${c.month}-${c.day}`}
                  type="button"
                  tabIndex={isFocus ? 0 : -1}
                  data-focus={isFocus}
                  aria-label={dayLabel(c)}
                  aria-pressed={selected}
                  onClick={() => pick(c)}
                  className={cx(
                    'h-9 rounded-control text-[13px] tabular-nums transition-colors duration-150',
                    selected
                      ? 'bg-accent-solid font-semibold text-on-accent'
                      : cx(
                          'hover:bg-surface-2',
                          c.inMonth ? 'text-fg' : 'text-subtle',
                          isToday && 'font-semibold text-accent-text',
                        ),
                    isToday && !selected && 'ring-1 ring-border-strong ring-inset',
                  )}
                >
                  {c.day}
                </button>
              );
            })}
          </div>

          {/* One footer row: the time on the left, the single primary action on the right. */}
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <div
              role="group"
              aria-label="Time"
              className="flex h-8 items-center gap-0.5 rounded-control border border-border-input bg-surface px-2 text-muted focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring-soft)]"
            >
              <Clock size={14} strokeWidth={1.5} aria-hidden className="mr-1.5 shrink-0" />
              <TimeField
                label="Hour"
                value={time.hour}
                max={23}
                onChange={(hour) => setTime({ hour })}
              />
              <span aria-hidden>:</span>
              <TimeField
                label="Minute"
                value={time.minute}
                max={59}
                onChange={(minute) => setTime({ minute })}
              />
              <span aria-hidden>:</span>
              <TimeField
                label="Second"
                value={time.second}
                max={59}
                onChange={(second) => setTime({ second })}
              />
            </div>
            <Button variant="primary" size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
