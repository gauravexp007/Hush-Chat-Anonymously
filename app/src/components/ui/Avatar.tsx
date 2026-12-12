import { cn } from '../../lib/cn';

interface AvatarProps {
  mask: string;
  color: string;
  size?: number;
  className?: string;
  online?: boolean;
}

/** Preset avatar: initials of the mask, one flat colour. No photos, no uploads. */
export function Avatar({ mask, color, size = 32, className, online }: AvatarProps) {
  const initials = mask
    .split('-')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <span
        aria-hidden
        className="inline-flex size-full items-center justify-center rounded-full font-semibold text-[#0b0f10]"
        style={{ backgroundColor: color, fontSize: Math.round(size * 0.36) }}
      >
        {initials}
      </span>
      {online ? (
        <span
          aria-hidden
          className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-accent"
        />
      ) : null}
    </span>
  );
}
