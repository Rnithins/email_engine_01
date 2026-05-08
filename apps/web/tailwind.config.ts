import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#101218',
        ash: '#252a36',
        mist: '#edf1f6',
        copper: '#d07b37',
        ember: '#ff8d4d',
        moss: '#5e8a61',
        sea: '#3a748d',
        pearl: '#f7f8fb',
        slateglass: '#122033',
        frost: '#dbe5f4',
        aurora: '#79a8ff',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Manrope"', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 24px 80px rgba(16, 18, 24, 0.18)',
        glass: '0 24px 80px rgba(15, 23, 42, 0.12)',
      },
      backgroundImage: {
        'grid-fade':
          'linear-gradient(rgba(16,18,24,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(16,18,24,0.08) 1px, transparent 1px)',
        'glass-wash':
          'linear-gradient(180deg, rgba(255,255,255,0.9), rgba(255,255,255,0.55))',
      },
    },
  },
  plugins: [],
};

export default config;
