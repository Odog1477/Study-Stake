// Study Stake design tokens. Every screen and component reads from here;
// no raw colours, sizes or fonts elsewhere.
import { Platform, type TextStyle } from 'react-native';

export const palette = {
  forest950: '#0D1A13',
  forest900: '#122219',
  forest850: '#172B20',
  forest800: '#1D3427',
  forest700: '#28443A',
  sage400: '#8FA388',
  sage300: '#AEBDA6',
  sage200: '#CBD5C3',
  ivory50: '#F6F1E6',
  cream200: '#E6DCC7',
  wood800: '#3A281C',
  wood600: '#6B4A31',
  amber500: '#C99A55',
  amber400: '#D8AE6C',
  clay500: '#C27A62',
  moss500: '#86B08F',
};

export const color = {
  bg: palette.forest950,
  surface: palette.forest900,
  surfaceRaised: palette.forest850,
  surfaceHigh: palette.forest800,
  border: 'rgba(246,241,230,0.08)',
  borderStrong: 'rgba(246,241,230,0.16)',
  text: palette.ivory50,
  textSecondary: palette.sage300,
  textMuted: 'rgba(203,213,195,0.55)',
  accent: palette.amber500,
  accentText: '#1B1408',
  accentSoft: 'rgba(201,154,85,0.14)',
  sage: palette.sage400,
  sageSoft: 'rgba(143,163,136,0.14)',
  success: palette.moss500,
  successSoft: 'rgba(134,176,143,0.14)',
  danger: palette.clay500,
  dangerSoft: 'rgba(194,122,98,0.14)',
  overlay: 'rgba(8,14,10,0.78)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const motion = { fast: 160, base: 240, slow: 420 } as const;

export const font = {
  display: 'Fraunces_500Medium',
  displaySemi: 'Fraunces_600SemiBold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
};

const tabular: TextStyle = Platform.OS === 'web' ? {} : { fontVariant: ['tabular-nums'] };

export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 46, letterSpacing: -0.6, color: color.text },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.3, color: color.text },
  heading: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26, color: color.text },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: color.text },
  bodyMedium: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: color.text },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: color.text },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: color.textSecondary },
  overline: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase', color: color.textMuted },
  number: { fontFamily: font.display, fontSize: 28, lineHeight: 32, color: color.text, ...tabular },
  timer: { fontFamily: font.display, fontSize: 64, lineHeight: 70, letterSpacing: -1, color: color.text, ...tabular },
} satisfies Record<string, TextStyle>;
