/** @type {import('tailwindcss').Config} */
// UI-DIET-SPEC 2.3: one neutral scale, one blue accent, red only for SOS and danger.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: v('canvas'),
        surface: v('surface'),
        subtle: v('subtle'),
        line: v('line'),
        ink: { DEFAULT: v('ink'), 2: v('ink-2'), 3: v('ink-3') },
        accent: v('accent'),
        danger: { DEFAULT: v('danger'), soft: v('danger-soft'), ink: v('danger-ink') },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      zIndex: {
        map: '0',
        markers: '10',
        controls: '20',
        dock: '30',
        'drive-mode': '40',
        sheet: '50',
        toast: '60',
        'sos-overlay': '70',
      },
      boxShadow: { overlay: '0 1px 3px rgb(0 0 0 / 0.14)' },
      keyframes: {
        'sheet-up': { from: { transform: 'translateY(16px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
      },
      animation: { 'sheet-up': 'sheet-up 150ms ease-out' },
    },
  },
  plugins: [],
};
