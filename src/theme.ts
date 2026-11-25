import { MD3DarkTheme, MD3LightTheme, configureFonts, useTheme, type MD3Theme } from 'react-native-paper';

export const palette = {
  light: {
    canvas: '#f3f4f8',
    surface: '#ffffff',
    surface2: '#f7f7fb',
    line: '#e5e6ef',
    ink: '#191b2c',
    ink2: '#5b5f76',
    ink3: '#8c90a6',
    brand: '#4338ca',
    brandHover: '#3730a3',
    brandSoft: '#eeedff',
    brandInk: '#3730a3',
    night: '#16152b',
    night2: '#222140',
    marigold: '#f5b83d',
  },
  dark: {
    canvas: '#0e0e1a',
    surface: '#171728',
    surface2: '#1d1d31',
    line: '#2a2a42',
    ink: '#ececf6',
    ink2: '#a5a7be',
    ink3: '#6f7290',
    brand: '#7c78ff',
    brandHover: '#948fff',
    brandSoft: '#25244a',
    brandInk: '#b9b6ff',
    night: '#0a0a14',
    night2: '#1a1930',
    marigold: '#f5b83d',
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
      onPrimary: '#ffffff',
      primaryContainer: c.brandSoft,
      onPrimaryContainer: c.brandInk,
      secondary: c.marigold,
      onSecondary: '#2b2200',
      secondaryContainer: dark ? '#3a2f14' : '#fdf1d6',
      onSecondaryContainer: dark ? '#f7d489' : '#5a4300',
      tertiary: dark ? '#7dd3c0' : '#0f766e',
      onTertiary: '#ffffff',
      tertiaryContainer: dark ? '#0f3a34' : '#d7f5ef',
      onTertiaryContainer: dark ? '#9ce8d9' : '#0b4f48',
      background: c.canvas,
      onBackground: c.ink,
      surface: c.surface,
      onSurface: c.ink,
      surfaceVariant: c.surface2,
      onSurfaceVariant: c.ink2,
      surfaceDisabled: dark ? 'rgba(236,236,246,0.12)' : 'rgba(25,27,44,0.12)',
      onSurfaceDisabled: dark ? 'rgba(236,236,246,0.38)' : 'rgba(25,27,44,0.38)',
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
