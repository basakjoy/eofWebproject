// Theme-aware utility functions for consistent theming across the app
import { useThemeStore } from '@/store/themeStore';

export const getThemeColors = (theme: 'light' | 'dark') => {
  if (theme === 'light') {
    return {
      bg: {
        primary: '#F3F7F3',
        secondary: '#FFFFFF',
        tertiary: '#E7F0E8',
        card: '#FFFFFF',
        hover: '#EAF1E9',
      },
      text: {
        primary: '#17231A',
        secondary: '#536359',
        tertiary: '#6F7F72',
      },
      border: 'rgba(47, 74, 56, 0.16)',
      shadow: 'rgba(47, 74, 56, 0.12)',
    };
  }

  return {
    bg: {
      primary: '#050807',
      secondary: '#0A0F0D',
      tertiary: '#151C18',
      card: '#0F1512',
      hover: '#151C18',
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#AAB3AC',
      tertiary: '#8A918D',
    },
    border: 'rgba(255, 255, 255, 0.08)',
    shadow: 'rgba(0, 0, 0, 0.4)',
  };
};

export const useThemeColors = () => {
  const theme = useThemeStore((state) => state.theme);
  return getThemeColors(theme);
};
