/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"SF Mono"',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        citron: '#E8F042',
        coral: '#F48444',
        plum: '#6D28D9',
        ink: '#161514',
        sand: '#F5EEE4',
        obsidian: '#0C0B0A',
        surface: {
          light: '#FCFBF8',
          subtleLight: '#F4ECE1',
          dark: '#181614',
          subtleDark: '#221F1C',
        },
      },
      borderRadius: {
        '2xl': '20px',
        '3xl': '26px',
        '4xl': '32px',
      },
      boxShadow: {
        studio:
          '0 12px 32px -12px rgba(22, 21, 20, 0.09), 0 1px 2px rgba(22, 21, 20, 0.04)',
        'studio-lg':
          '0 24px 56px -18px rgba(22, 21, 20, 0.16), 0 4px 12px -4px rgba(22, 21, 20, 0.06)',
        'studio-dark':
          '0 20px 48px -16px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        'citron-glow': '0 10px 28px -8px rgba(232, 240, 66, 0.42)',
      },
      animation: {
        'orb-spin': 'orbRotate 10s linear infinite',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
      },
      keyframes: {
        orbRotate: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.75', transform: 'scale(0.98)' },
          '50%': { opacity: '1', transform: 'scale(1.03)' },
        },
      },
    },
  },
  variants: {
    extend: {
      visibility: ['group-hover'],
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
