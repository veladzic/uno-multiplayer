import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        table: '#0a4a30'
      },
      boxShadow: {
        table: '0 0 30px rgba(0, 0, 0, 0.45)'
      }
    }
  },
  plugins: []
};

export default config;
