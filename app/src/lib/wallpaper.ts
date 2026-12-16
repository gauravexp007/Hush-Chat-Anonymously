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
  | 'rays'
  | 'linen'
  | 'mesh'
  | 'carbon'
  | 'scale'
  | 'checks'
  | 'stars'
  | 'waves'
  | 'cross';

export type WallpaperGroup = 'Plain' | 'Gradients' | 'Patterns' | 'Textures';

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
    css:
      'linear-gradient(160deg, color-mix(in srgb, var(--accent-2) 48%, #04121a) 0%, ' +
      'color-mix(in srgb, var(--accent) 16%, #071018) 50%, #05090f 100%)',
    wash: true,
  },
  {
    id: 'ember',
    label: 'Ember',
    group: 'Gradients',
    css:
      'linear-gradient(160deg, color-mix(in srgb, var(--accent-2) 52%, #3a120c) 0%, ' +
      'color-mix(in srgb, var(--accent) 20%, #1c0d0b) 54%, #120b0a 100%)',
    wash: true,
  },
  {
    id: 'aurora',
    label: 'Aurora',
    group: 'Gradients',
    css:
      'radial-gradient(120% 90% at 12% 0%, var(--accent) 0%, transparent 56%), ' +
      'radial-gradient(110% 90% at 88% 100%, var(--accent-2) 0%, transparent 58%), ' +
      'linear-gradient(var(--bg), var(--bg))',
    wash: true,
  },
  {
    id: 'sunrise',
    label: 'Sunrise',
    group: 'Gradients',
    css:
      'linear-gradient(160deg, color-mix(in srgb, var(--accent-1) 75%, #ffe0b0) 0%, ' +
      'color-mix(in srgb, var(--accent-3) 72%, #ffb192) 55%, ' +
      'color-mix(in srgb, var(--accent-2) 76%, #e07a68) 100%)',
    wash: true,
  },
  {
    id: 'paper',
    label: 'Paper',
    group: 'Gradients',
    css:
      'linear-gradient(160deg, color-mix(in srgb, var(--accent-1) 30%, #f7efe2) 0%, ' +
      'color-mix(in srgb, var(--accent-3) 28%, #ecdfc9) 100%)',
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
  {
    id: 'linen',
    label: 'Linen',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'repeating-linear-gradient(0deg, color-mix(in srgb, var(--line) 55%, transparent) 0 1px, transparent 1px 4px), ' +
      'repeating-linear-gradient(90deg, color-mix(in srgb, var(--line) 40%, transparent) 0 1px, transparent 1px 4px)',
    size: '8px 8px',
  },
  {
    id: 'mesh',
    label: 'Mesh',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'repeating-linear-gradient(60deg, color-mix(in srgb, var(--line) 50%, transparent) 0 1px, transparent 1px 18px), ' +
      'repeating-linear-gradient(-60deg, color-mix(in srgb, var(--line) 50%, transparent) 0 1px, transparent 1px 18px)',
  },
  {
    id: 'carbon',
    label: 'Carbon',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'repeating-linear-gradient(45deg, color-mix(in srgb, var(--line) 65%, transparent) 0 2px, transparent 2px 7px), ' +
      'repeating-linear-gradient(-45deg, color-mix(in srgb, var(--line) 45%, transparent) 0 2px, transparent 2px 7px)',
    size: '14px 14px',
  },
  {
    id: 'scale',
    label: 'Scales',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'radial-gradient(circle at 50% 100%, transparent 58%, color-mix(in srgb, var(--line) 70%, transparent) 60% 64%, transparent 66%)',
    size: '26px 14px',
  },
  {
    id: 'checks',
    label: 'Checks',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'conic-gradient(color-mix(in srgb, var(--line) 45%, transparent) 25%, transparent 0 50%, ' +
      'color-mix(in srgb, var(--line) 45%, transparent) 0 75%, transparent 0)',
    size: '22px 22px',
  },
  {
    id: 'stars',
    label: 'Stars',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'radial-gradient(circle, color-mix(in srgb, var(--line) 75%, transparent) 1.2px, transparent 1.6px), ' +
      'radial-gradient(circle, color-mix(in srgb, var(--line) 55%, transparent) 1px, transparent 1.4px)',
    size: '34px 34px, 46px 46px',
  },
  {
    id: 'waves',
    label: 'Waves',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'repeating-radial-gradient(circle at 50% 120%, transparent 0 13px, ' +
      'color-mix(in srgb, var(--line) 60%, transparent) 13px 14px, transparent 14px 22px)',
    size: '56px 26px',
  },
  {
    id: 'cross',
    label: 'Cross',
    group: 'Textures',
    base: 'var(--bg)',
    css:
      'radial-gradient(circle, color-mix(in srgb, var(--line) 80%, transparent) 1.3px, transparent 1.6px), ' +
      'repeating-linear-gradient(0deg, color-mix(in srgb, var(--line) 34%, transparent) 0 1px, transparent 1px 26px), ' +
      'repeating-linear-gradient(90deg, color-mix(in srgb, var(--line) 34%, transparent) 0 1px, transparent 1px 26px)',
    size: '26px 26px, 26px 26px, 26px 26px',
  },
];

export const wallpaperById = (id: WallpaperId): Wallpaper =>
  WALLPAPERS.find((item) => item.id === id) ?? WALLPAPERS[0];
