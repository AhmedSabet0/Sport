import type { TrendStatus } from '../domain/types';

/**
 * The palette comes from the exercise pictures: a light studio, powder-coated steel, and red for the
 * muscle at work. Red always means "work", green always means "done" or "go".
 */
export const colors = {
  bg: '#F3F5F9',
  surface: '#FFFFFF',
  surfaceAlt: '#E9EDF3',
  border: '#DCE1E9',
  text: '#23272F',
  textDim: '#59626F',
  textFaint: '#7C8593',
  primary: '#23272F',
  primaryDim: '#E1E6EE',
  onPrimary: '#FFFFFF',
  work: '#DB3329',
  workDim: '#FCE9E7',
  good: '#15803D',
  goodDim: '#DFF3E6',
  danger: '#B3261E',
  dangerDim: '#FBE7E5',
  warning: '#8A5A00',
  warningDim: '#FFF1CC',
  info: '#1F5FBF',
  infoDim: '#E3ECFB',
} as const;

/** How hard a muscle part works; the same colours are in the muscle pictures. */
export const levelColors = { 3: '#D12A2A', 2: '#F9862B', 1: '#F7CF36' } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;
export const fonts = { body: 'Barlow', display: 'Barlow Condensed' } as const;

export const statusStyle: Record<TrendStatus, { fg: string; bg: string; label: string }> = {
  progressing: { fg: colors.good, bg: colors.goodDim, label: 'Progressing' },
  plateau: { fg: colors.warning, bg: colors.warningDim, label: 'Plateau' },
  regressing: { fg: colors.danger, bg: colors.dangerDim, label: 'Going down' },
  insufficient_data: { fg: colors.textDim, bg: colors.surfaceAlt, label: 'Need more data' },
};
