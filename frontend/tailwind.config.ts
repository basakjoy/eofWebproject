import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    screens: {
      xs: '320px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      fontFamily: {
        sans: ['var(--font-poppins)', 'Inter', 'Segoe UI', 'sans-serif'],
        poppins: ['var(--font-poppins)', 'Inter', 'Segoe UI', 'sans-serif'],
        mono: ['var(--font-mono)', 'IBM Plex Mono', 'SFMono-Regular', 'monospace'],
        monument: ['var(--font-monument)', 'var(--font-inter)', 'Inter', 'sans-serif'],
      },
      colors: {
        // Logo-derived brand: Royal Sapphire Blue (#1A73E8 / #0D73ED)
        primary: {
          DEFAULT: '#1A73E8',
          hover: '#1557B0',
          dark: '#0D47A1',
          light: '#4285F4',
          foreground: '#FFFFFF',
        },
        brand: {
          blue: '#1A73E8',
          sapphire: '#0D73ED',
          royal: '#2563EB',
          cyan: '#0EA5E9',
          navy: '#0B132B',
          midnight: '#070A10',
        },

        // Dark surfaces
        obsidian: '#06090F',
        'panel-dark': '#0B111C',
        'card-dark': '#101726',
        'elevated-dark': '#162033',

        // Light surfaces
        'panel-light': '#FFFFFF',
        'card-light': '#FFFFFF',
        'elevated-light': '#F1F5F9',

        background: 'var(--bg-primary)',
        foreground: 'var(--text-primary)',
        'muted-foreground': 'var(--text-secondary)',
        border: 'var(--border-color)',

        // Trading semantics
        profit: {
          DEFAULT: '#10B981',
          muted: 'rgba(16, 185, 129, 0.12)',
        },
        loss: {
          DEFAULT: '#EF4444',
          muted: 'rgba(239, 68, 68, 0.12)',
        },
        warning: '#F59E0B',
        info: '#0EA5E9',

        sidebar: {
          DEFAULT: 'var(--sidebar-background)',
          foreground: 'var(--sidebar-foreground)',
          primary: 'var(--sidebar-primary)',
          'primary-foreground': '#FFFFFF',
          accent: 'rgba(26, 115, 232, 0.12)',
          'accent-foreground': 'var(--sidebar-foreground)',
          border: 'var(--sidebar-border)',
          ring: '#1A73E8',
        },
      },
      spacing: {
        'sidebar-expanded': '256px',
        'sidebar-collapsed': '80px',
      },
      maxWidth: {
        site: '1280px',
      },
      boxShadow: {
        glow: '0 10px 30px -10px rgba(26, 115, 232, 0.35)',
        'glow-lg': '0 20px 50px -15px rgba(26, 115, 232, 0.45)',
        'premium-card': '0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.02)',
        'premium-dark': '0 10px 30px -5px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        marquee: 'marquee 30s linear infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;