import { MD3DarkTheme, MD3LightTheme, configureFonts, useTheme, type MD3Theme } from 'react-native-paper';

/**
 * Solid colors only: no gradients anywhere in the app.
 * Light = mud yellow on warm white. Dark = mud yellow on grayish black.
 * Every text/fill pair here clears WCAG AA (4.5:1) for body text.
 */
export const palette = {
  light: {
    canvas: '#f6f4ee',
    surface: '#ffffff',
    surface2: '#f1ede3',
    line: '#e4ded0',
    ink: '#1f1c16',
    ink2: '#5e574a',
    ink3: '#77705f',
    brand: '#b38b2e',
    brandHover: '#9c7824',
    brandSoft: '#f3ecd9',
    brandInk: '#7a5a12',
    onBrand: '#1c1606',
    night: '#0f0e0c',
    night2: '#1f1c16',
    marigold: '#b38b2e',
    good: '#2f5d3a',
    goodSoft: '#e2eddd',
    warn: '#9a3f12',
    warnSoft: '#fbe4d4',
    bad: '#8f1f2c',
    badSoft: '#f8e0e0',
  },
  dark: {
    canvas: '#141414',
    surface: '#1c1c1c',
    surface2: '#242424',
    line: '#313131',
    ink: '#ecebe7',
    ink2: '#b0ada5',
    ink3: '#8f8b82',
    brand: '#c9a24a',
    brandHover: '#d6b35f',
    brandSoft: '#2b2516',
    brandInk: '#dcc07e',
    onBrand: '#18140a',
    night: '#0f0e0c',
    night2: '#1c1c1c',
    marigold: '#c9a24a',
    good: '#a8d4a8',
    goodSoft: '#1d2b1f',
    warn: '#f2b48c',
    warnSoft: '#3d2414',
    bad: '#f4a9b0',
    badSoft: '#3a1c20',
  },
} as const;

export type AppColors = { [K in keyof (typeof palette)['light']]: string };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

const fonts = configureFonts({
  config: {
    displayLarge: { fontFamily: 'BricolageGrotesque_700Bold' },
    displayMedium: { fontFamily: 'BricolageGrotesque_700Bold' },
    displaySmall: { fontFamily: 'BricolageGrotesque_600SemiBold' },
    headlineLarge: { fontFamily: 'BricolageGrotesque_700Bold' },
    headlineMedium: { fontFamily: 'BricolageGrotesque_600SemiBold' },
    headlineSmall: { fontFamily: 'BricolageGrotesque_600SemiBold' },
    titleLarge: { fontFamily: 'BricolageGrotesque_600SemiBold' },
    titleMedium: { fontFamily: 'HankenGrotesk_600SemiBold' },
    titleSmall: { fontFamily: 'HankenGrotesk_600SemiBold' },
    labelLarge: { fontFamily: 'HankenGrotesk_600SemiBold' },
    labelMedium: { fontFamily: 'HankenGrotesk_500Medium' },
    labelSmall: { fontFamily: 'HankenGrotesk_500Medium' },
    bodyLarge: { fontFamily: 'HankenGrotesk_400Regular' },
    bodyMedium: { fontFamily: 'HankenGrotesk_400Regular' },
    bodySmall: { fontFamily: 'HankenGrotesk_400Regular' },
  },
});

function buildTheme(dark: boolean): MD3Theme {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const c = dark ? palette.dark : palette.light;

  return {
    ...base,
    roundness: 4,
    fonts,
    colors: {
      ...base.colors,
      primary: c.brand,
      onPrimary: c.onBrand,
      primaryContainer: c.brandSoft,
      onPrimaryContainer: c.brandInk,
      secondary: c.brand,
      onSecondary: c.onBrand,
      secondaryContainer: c.brandSoft,
      onSecondaryContainer: c.brandInk,
      tertiary: c.good,
      onTertiary: dark ? c.onBrand : '#ffffff',
      tertiaryContainer: c.goodSoft,
      onTertiaryContainer: c.good,
      error: dark ? c.bad : '#b3261e',
      errorContainer: c.badSoft,
      onErrorContainer: c.bad,
      background: c.canvas,
      onBackground: c.ink,
      surface: c.surface,
      onSurface: c.ink,
      surfaceVariant: c.surface2,
      onSurfaceVariant: c.ink2,
      surfaceDisabled: dark ? 'rgba(236,235,231,0.12)' : 'rgba(31,28,22,0.12)',
      onSurfaceDisabled: dark ? 'rgba(236,235,231,0.38)' : 'rgba(31,28,22,0.38)',
      outline: c.line,
      outlineVariant: c.line,
      inverseSurface: c.night,
      inverseOnSurface: c.canvas,
      inversePrimary: c.brandHover,
      elevation: {
        ...base.colors.elevation,
        level0: 'transparent',
        level1: c.surface,
        level2: c.surface2,
        level3: c.surface2,
        level4: c.surface2,
        level5: c.surface2,
      },
    },
  };
}

export const lightTheme = buildTheme(false);
export const darkTheme = buildTheme(true);

export function useAppColors(): AppColors {
  const theme = useTheme();
  return theme.dark ? palette.dark : palette.light;
}
