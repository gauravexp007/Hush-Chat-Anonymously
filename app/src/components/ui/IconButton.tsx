import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

const variants = {
  plain:
    'border border-line/70 bg-surface2/50 text-muted hover:border-accent/50 hover:bg-surface2 hover:text-text',
  ghost: 'border border-transparent bg-transparent text-muted hover:bg-surface2 hover:text-text',
  solid: 'border border-transparent bg-accent text-accent-ink hover:brightness-105',
} as const;

export function IconButton({
  label,
  variant = 'plain',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: keyof typeof variants;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-[transform,background-color,color,border-color] duration-300 ease-[cubic-bezier(.34,1.32,.64,1)] hover:scale-105 active:scale-90',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
