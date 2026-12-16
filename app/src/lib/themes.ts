import type { ThemeName } from './types';

export const THEMES: Array<{
  id: ThemeName;
  label: string;
  swatch: [string, string, string];
}> = [
  { id: 'midnight', label: 'Midnight', swatch: ['#0D0B16', '#211B34', '#C4AEF7'] },
  { id: 'neon', label: 'Neon', swatch: ['#070B12', '#162033', '#2BF5D1'] },
  { id: 'forest', label: 'Forest', swatch: ['#07100C', '#16281F', '#7BE495'] },
  { id: 'pastel', label: 'Pastel', swatch: ['#FDF4EE', '#F8E9DF', '#E8925A'] },
  { id: 'retro', label: 'Retro', swatch: ['#F2E3C3', '#ECD9B3', '#E4572E'] },
  { id: 'daylight', label: 'Daylight', swatch: ['#F2F5F7', '#E7EDF1', '#3D9BE0'] },
];
