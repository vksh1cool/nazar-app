/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand colors
        primary: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626', // Main brand red
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
        // Report type colors
        pothole: {
          light: '#fca5a5',
          DEFAULT: '#dc2626',
          dark: '#991b1b',
        },
        garbage: {
          light: '#fcd34d',
          DEFAULT: '#f59e0b',
          dark: '#b45309',
        },
        jam: {
          light: '#fdba74',
          DEFAULT: '#ea580c',
          dark: '#c2410c',
        },
        // Status colors
        unverified: {
          DEFAULT: '#9ca3af',
        },
        verified: {
          DEFAULT: '#22c55e',
        },
        resolved: {
          DEFAULT: '#3b82f6',
        },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      zIndex: {
        'map': 0,
        'markers': 10,
        'controls': 20,
        'sos-button': 30,
        'drive-mode': 40,
        'sos-overlay': 50,
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'wiggle': 'wiggle 1s ease-in-out infinite',
        'countdown': 'countdown 5s linear',
      },
      keyframes: {
        wiggle: {
          '0%, 100%': { transform: 'rotate(-3deg)' },
          '50%': { transform: 'rotate(3deg)' },
        },
        countdown: {
          '0%': { transform: 'scale(0.8)', opacity: 0.5 },
          '50%': { transform: 'scale(1.2)', opacity: 1 },
          '100%': { transform: 'scale(1)', opacity: 0.8 },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'sans-serif'],
      },
      boxShadow: {
        'sos': '0 0 50px 10px rgba(220, 38, 38, 0.5)',
        'report': '0 2px 8px rgba(0, 0, 0, 0.1)',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}
