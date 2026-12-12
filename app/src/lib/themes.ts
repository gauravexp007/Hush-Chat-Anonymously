import type { ThemeName } from './types';

export const THEMES: Array<{
  id: ThemeName;
  label: string;
  swatch: [string, string, string];
}> = [
  { id: 'midnight', label: 'Midnight', swatch: ['#0E1113', '#21282B', '#C6F24E'] },
  { id: 'neon', label: 'Neon', swatch: ['#070B0D', '#16232A', '#2BF5D1'] },
  { id: 'forest', label: 'Forest', swatch: ['#0B1410', '#1A2B23', '#7BE495'] },
  { id: 'pastel', label: 'Pastel', swatch: ['#FBF3EC', '#F4E7DC', '#FFC46B'] },
  { id: 'retro', label: 'Retro', swatch: ['#F2E3C3', '#EFDCB4', '#FF6B3D'] },
  { id: 'daylight', label: 'Daylight', swatch: ['#F2F5F7', '#E7EDF1', '#7FC8F8'] },
];
