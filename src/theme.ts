import { MD3DarkTheme, MD3LightTheme, configureFonts, useTheme, type MD3Theme } from 'react-native-paper';

/**
 * Mirrors the webapp tokens in peoplehub/src/app/globals.css (OKLCH converted to sRGB hex):
 * primary is PeopleHub indigo (hue 277), neutrals are tinted toward it. No gold, no gradients.
 * Text/fill pairs clear WCAG AA (4.5:1) for body text; onBrand is white as in the webapp.
 */
export const palette = {
  light: {
    canvas: '#f8f9fc', // --sidebar: page behind white cards
    surface: '#ffffff', // --card
    surface2: '#f3f4f8', // --secondary / --muted
    line: '#e5e6ec', // --border
    ink: '#0f111a', // --foreground
    ink2: '#4a4d5e',
    ink3: '#656878', // --muted-foreground
    brand: '#4f46e5', // --primary
    brandHover: '#4338ca',
    brandSoft: '#eceffe', // --accent
    brandInk: '#3b30b6', // --accent-foreground
    onBrand: '#ffffff', // --primary-foreground
    night: '#131428', // --night
    night2: '#1e2030',
    good: '#2f5d3a',
    goodSoft: '#e2eddd',
    warn: '#9a3f12',
    warnSoft: '#fbe4d4',
    bad: '#8f1f2c',
    badSoft: '#f8e0e0',
  },
  dark: {
    canvas: '#0b0c11', // --background
    surface: '#13141c', // --card
    surface2: '#21232e', // --secondary
    line: '#262833', // --border (white @ 9%)
    ink: '#f2f3f7', // --foreground
    ink2: '#c3c6d4',
    ink3: '#9da0b1', // --muted-foreground
    brand: '#6263f7', // --primary
    brandHover: '#7d86ff', // --ring
    brandSoft: '#232641', // --accent
    brandInk: '#c2ccff', // --accent-foreground
    onBrand: '#ffffff',
    night: '#05050d', // --night
    night2: '#13141c',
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
      onTertiary: dark ? '#0b0c11' : '#ffffff',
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
      surfaceDisabled: dark ? 'rgba(242,243,247,0.12)' : 'rgba(15,17,26,0.12)',
      onSurfaceDisabled: dark ? 'rgba(242,243,247,0.38)' : 'rgba(15,17,26,0.38)',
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
