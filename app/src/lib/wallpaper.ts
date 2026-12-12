/**
 * Chat wallpapers. Each one is a plain CSS background, so a theme can be
 * swapped underneath without a reload. `veil` washes the artwork toward the
 * theme background so meta text keeps its contrast on every theme.
 */
export type WallpaperId =
  | 'plain'
  | 'dusk'
  | 'ember'
  | 'aurora'
  | 'sunrise'
  | 'paper'
  | 'dots'
  | 'grid'
  | 'rays';

export type WallpaperGroup = 'Plain' | 'Gradients' | 'Patterns';

export interface Wallpaper {
  id: WallpaperId;
  label: string;
  group: WallpaperGroup;
  /** CSS background-image. Patterns use theme tokens (--line). */
  css?: string;
  /** Background colour under the image. */
  base?: string;
  size?: string;
  /** Wash the artwork toward --bg so meta text keeps contrast. Gradient presets only. */
  wash?: boolean;
}

export const WALLPAPERS: Wallpaper[] = [
  { id: 'plain', label: 'Plain', group: 'Plain' },
  {
    id: 'dusk',
    label: 'Dusk',
    group: 'Gradients',
    css: 'linear-gradient(160deg, #123a34 0%, #0d2026 48%, #0a1418 100%)',
    wash: true,
  },
  {
    id: 'ember',
    label: 'Ember',
    group: 'Gradients',
    css: 'linear-gradient(160deg, #4a221a 0%, #2a1614 52%, #140f0f 100%)',
    wash: true,
  },
  {
    id: 'aurora',
    label: 'Aurora',
    group: 'Gradients',
    css:
      'radial-gradient(120% 90% at 12% 0%, #2bf5d1 0%, transparent 56%), ' +
      'radial-gradient(110% 90% at 88% 100%, #c6f24e 0%, transparent 58%), ' +
      'linear-gradient(#0a1413, #0a1413)',
    wash: true,
  },
  {
    id: 'sunrise',
    label: 'Sunrise',
    group: 'Gradients',
    css: 'linear-gradient(160deg, #ffe0b0 0%, #ffb192 55%, #e07a68 100%)',
    wash: true,
  },
  {
    id: 'paper',
    label: 'Paper',
    group: 'Gradients',
    css: 'linear-gradient(160deg, #f7efe2 0%, #ecdfc9 100%)',
    wash: true,
  },
  {
    id: 'dots',
    label: 'Dots',
    group: 'Patterns',
    base: 'var(--bg)',
    css: 'radial-gradient(var(--line) 1.2px, transparent 1.4px)',
    size: '18px 18px',
  },
  {
    id: 'grid',
    label: 'Grid',
    group: 'Patterns',
    base: 'var(--bg)',
    css:
      'linear-gradient(var(--line) 1px, transparent 1px), ' +
      'linear-gradient(90deg, var(--line) 1px, transparent 1px)',
    size: '24px 24px',
  },
  {
    id: 'rays',
    label: 'Rays',
    group: 'Patterns',
    base: 'var(--bg)',
    css: 'repeating-linear-gradient(45deg, var(--line) 0 1px, transparent 1px 16px)',
  },
];

export const wallpaperById = (id: WallpaperId): Wallpaper =>
  WALLPAPERS.find((item) => item.id === id) ?? WALLPAPERS[0];
