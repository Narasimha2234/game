export const Colors = {
  // Mela Carnival Canopy & Fairground Backgrounds
  background: '#190B28',
  backgroundDeep: '#11061D',
  surface: '#26113B',
  surfaceAlt: '#33174E',

  // Lacquered Toy-Wood & Carved Rails
  woodDark: '#3B150E',
  woodMid: '#5C2216',
  woodLight: '#7C3120',
  woodHighlight: '#A34832',

  // Gaming Table Felt
  feltLight: '#135E45',
  feltMid: '#0D4734',
  feltDark: '#082E22',

  // Primary & Festival Accents
  primaryDeep: '#4C1D95',
  primary: '#7C3AED',
  primaryLight: '#A855F7',

  // Saffron, Gold & Brass
  goldBright: '#FDE047',
  gold: '#FACC15',
  saffron: '#FB923C',
  saffronDark: '#EA580C',
  amberDeep: '#92400E',

  // Secondary & Playful Accents
  secondary: '#EC4899',
  secondaryLight: '#F472B6',
  accent: '#FACC15',
  accentLight: '#FEF08A',
  teal: '#14B8A6',

  // Text
  textPrimary: '#FFFBEB',
  textSecondary: '#E9D5FF',
  textMuted: '#A78BFA',

  // Status
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',

  // Dice
  diceBody: '#FFFDF7',
  dicePip: '#1E1035',
  diceShadow: 'rgba(0,0,0,0.65)',

  // Overlays & Borders
  glassBackground: 'rgba(38, 17, 59, 0.84)',
  glassBorder: 'rgba(250, 204, 21, 0.28)',
  glowPrimary: 'rgba(251, 146, 60, 0.45)',
  glowAccent: 'rgba(250, 204, 21, 0.35)',

  // Gradients
  gradientCanopy: ['#1B0A2E', '#2E1045', '#1F0B2C'] as const,
  gradientWood: ['#7C3120', '#5C2216', '#3B150E'] as const,
  gradientFelt: ['#135E45', '#0D4734', '#082E22'] as const,
  gradientGold: ['#FEF08A', '#FACC15', '#EA580C'] as const,
  gradientButton: ['#FDE047', '#FB923C', '#EA580C'] as const,
  gradientPrimary: ['#EC4899', '#8B5CF6'] as const,
  gradientBackground: ['#190B28', '#2A1142'] as const,
  gradientTable: ['#135E45', '#082E22'] as const,
} as const;

export const SYMBOL_META: Record<
  number,
  {
    name: string;
    gradient: readonly [string, string];
    border: string;
    glow: string;
  }
> = {
  1: {
    name: 'BAT',
    gradient: ['#4C1D95', '#2E1065'],
    border: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.45)',
  },
  2: {
    name: 'DIAMOND',
    gradient: ['#0F766E', '#134E4A'],
    border: '#2DD4BF',
    glow: 'rgba(45, 212, 191, 0.45)',
  },
  3: {
    name: 'HEART',
    gradient: ['#9D174D', '#500724'],
    border: '#F472B6',
    glow: 'rgba(244, 114, 182, 0.45)',
  },
  4: {
    name: 'LEAF',
    gradient: ['#15803D', '#052E16'],
    border: '#4ADE80',
    glow: 'rgba(74, 222, 128, 0.45)',
  },
  5: {
    name: 'TREE',
    gradient: ['#B45309', '#451A03'],
    border: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.45)',
  },
  6: {
    name: 'CROWN',
    gradient: ['#B91C1C', '#450A0A'],
    border: '#FACC15',
    glow: 'rgba(250, 204, 21, 0.55)',
  },
};
