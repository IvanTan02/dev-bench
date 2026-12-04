import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { Button } from './Button';
import { cx } from './cx';

export interface MenuItem {
  label: string;
  /** Muted second line, e.g. what the action is for. */
  detail?: string;
  icon?: LucideIcon;
  onSelect: () => void;
}

/**
 * A button that opens a short list of actions (e.g. Export).
 * Keyboard: ↑/↓ move, Enter picks, Esc closes and returns focus to the button.
 */
export function Menu({
  label,
  icon,
  items,
  align = 'right',
}: {
  label: string;
  icon?: LucideIcon;
  items: MenuItem[];
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    const els = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      els[(i + d + els.length) % els.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      els[e.key === 'Home' ? 0 : els.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={root} className="relative">
      <Button
        ref={trigger}
        icon={icon}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {label}
        <ChevronDown size={14} strokeWidth={1.5} aria-hidden className="-mr-1 text-muted" />
      </Button>
      {open && (
        <div
          ref={list}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onKey}
          className={cx(
            'absolute top-full z-30 mt-1.5 w-64 rounded-panel border border-border-strong bg-surface p-1 shadow-popover',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className="flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left outline-none hover:bg-surface-2 focus:bg-surface-2"
              >
                {Icon && (
                  <Icon
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-muted"
                  />
                )}
                <span className="min-w-0">
                  <span className="block text-[13px] text-fg">{item.label}</span>
                  {item.detail && (
                    <span className="block text-[12px] leading-4 text-muted">{item.detail}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
