import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'quiet' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

const base =
  'jelly inline-flex select-none items-center justify-center gap-2 rounded-full font-medium hover:shadow-[0_12px_26px_-18px_rgba(0,0,0,0.8)] disabled:pointer-events-none disabled:opacity-45';

const variants: Record<Variant, string> = {
  primary: 'accent-grad text-accent-ink',
  quiet: 'bg-surface2 text-text hover:brightness-110 border border-line',
  ghost: 'bg-transparent text-muted hover:bg-surface2 hover:text-text',
  danger: 'bg-alert text-[#0e1113] hover:brightness-105',
};

const sizes: Record<Size, string> = {
  md: 'h-10 px-4 text-[16px]',
  lg: 'h-11 px-5 text-[16px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </button>
  );
}
