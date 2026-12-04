import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** One primary button per view at most (design rule). */
  variant?: Variant;
  icon?: LucideIcon;
  size?: 'md' | 'sm';
  children?: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent-solid border-accent-solid text-on-accent hover:brightness-110',
  secondary: 'bg-surface border-border-input text-fg hover:bg-surface-2',
  ghost: 'bg-transparent border-transparent text-muted hover:bg-fg/8 hover:text-fg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', icon: Icon, size = 'md', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-control border font-medium whitespace-nowrap transition-[background,filter,color] duration-150 disabled:opacity-50',
        size === 'md' ? 'h-8 px-3 text-[13px]' : 'h-7 px-2.5 text-[12.5px]',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={16} strokeWidth={1.5} aria-hidden />}
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  /** Required: icon-only buttons must have an accessible name. */
  label: string;
  active?: boolean;
}

export function IconButton({ icon: Icon, label, active, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-control transition-colors duration-150 hover:bg-fg/10 hover:text-fg',
        active ? 'text-accent-text' : 'text-muted',
        className,
      )}
      {...rest}
    >
      <Icon size={16} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
