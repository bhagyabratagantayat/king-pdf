import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fef2f2',
          100: '#fde8e8',
          200: '#f9c8c7',
          500: '#ef4444',
          600: '#e5322d',
          700: '#e5322d',
          800: '#c92520',
          900: '#991b1b',
        },
        ink: {
          DEFAULT: '#171717',
          muted: '#666666',
        },
        surface: {
          DEFAULT: '#ffffff',
          light: '#f7f7f7',
          border: '#eaeaea',
        },
      },
    },
  },
  plugins: [],
};

export default config;
