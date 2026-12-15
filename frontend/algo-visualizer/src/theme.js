import { createTheme } from '@mui/material/styles';

export const SANS_FONT = '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const MONO_FONT = '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, monospace';

export function buildAppTheme(mode = 'light') {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#6366f1' : '#4f46e5',
        light: isDark ? '#818cf8' : '#6366f1',
        dark: isDark ? '#4338ca' : '#3730a3',
      },
      secondary: {
        main: isDark ? '#2dd4bf' : '#0d9488',
      },
      success: {
        main: isDark ? '#34d399' : '#059669',
      },
      warning: {
        main: isDark ? '#fbbf24' : '#d97706',
      },
      error: {
        main: isDark ? '#f87171' : '#dc2626',
      },
      background: {
        default: isDark ? '#0b1120' : '#f1f5f9',
        paper: isDark ? '#111827' : '#ffffff',
      },
      divider: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.09)',
      text: {
        primary: isDark ? '#f1f5f9' : '#0f172a',
        secondary: isDark ? '#94a3b8' : '#475569',
      },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: SANS_FONT,
      h6: {
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      subtitle1: {
        fontWeight: 700,
        letterSpacing: '-0.015em',
      },
      subtitle2: {
        fontWeight: 700,
        letterSpacing: '-0.01em',
      },
      button: {
        fontWeight: 600,
        textTransform: 'none',
        letterSpacing: '-0.005em',
      },
    },
    components: {
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
          outlined: {
            borderColor: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.09)',
            boxShadow: isDark
              ? '0 4px 20px -4px rgba(0, 0, 0, 0.45)'
              : '0 2px 12px -2px rgba(15, 23, 42, 0.05)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
          },
        },
      },
    },
  });
}
