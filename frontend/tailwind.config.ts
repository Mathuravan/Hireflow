import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: { extend: { colors: { ink: '#1c2b2a', paper: '#f6f7f4', brand: { DEFAULT: '#0f5f5a', dark: '#0a4743', soft: '#e1efed' } } } },
  plugins: [],
};
export default config;
