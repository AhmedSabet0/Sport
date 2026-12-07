import type { TrendStatus } from '../domain/types';

export const colors = {
  bg: '#0B0F14',
  surface: '#131A23',
  surfaceAlt: '#1A2330',
  border: '#243041',
  text: '#E8EEF5',
  textDim: '#93A1B3',
  textFaint: '#5F6E80',
  primary: '#4ADE80',
  primaryDim: '#163A25',
  onPrimary: '#04210E',
  danger: '#F87171',
  dangerDim: '#3B1717',
  warning: '#FBBF24',
  warningDim: '#3A2D0F',
  info: '#60A5FA',
  infoDim: '#12294A',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const statusStyle: Record<TrendStatus, { fg: string; bg: string; label: string }> = {
  progressing: { fg: colors.primary, bg: colors.primaryDim, label: 'Progressing' },
  plateau: { fg: colors.warning, bg: colors.warningDim, label: 'Plateau' },
  regressing: { fg: colors.danger, bg: colors.dangerDim, label: 'Regressing' },
  insufficient_data: { fg: colors.textDim, bg: colors.surfaceAlt, label: 'Need more data' },
};
