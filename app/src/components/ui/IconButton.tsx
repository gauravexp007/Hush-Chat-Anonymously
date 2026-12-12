import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

const variants = {
  plain: 'text-muted hover:bg-surface2 hover:text-text',
  solid: 'bg-accent text-accent-ink hover:brightness-105',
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
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-[transform,background-color,color] duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:scale-105 active:scale-90',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
