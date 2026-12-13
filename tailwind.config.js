/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#07090a',
          900: '#0b0e10',
          850: '#0f1316',
          800: '#13181c',
          750: '#171d22',
          700: '#1d242a',
        },
        haze: {
          100: '#eef1f3',
          300: '#c3cbd2',
          400: '#9aa5ae',
          500: '#78838d',
          600: '#5b656e',
        },
        signal: {
          DEFAULT: '#ff6a2b',
          soft: '#ff8a56',
          dim: '#7a3415',
        },
        gain: {
          DEFAULT: '#38d996',
          soft: '#7cf0bd',
          dim: '#123f2e',
        },
        loss: {
          DEFAULT: '#ff5f6d',
          soft: '#ff9aa3',
          dim: '#4a1a20',
        },
        warn: '#f5b73d',
      },
      fontFamily: {
        sans: ['DM Sans', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 18px 60px -20px rgba(0,0,0,0.75)',
        lift: '0 10px 40px -18px rgba(0,0,0,0.8)',
      },
      borderRadius: {
        card: '14px',
      },
      keyframes: {
        flashUp: {
          '0%': { backgroundColor: 'rgba(56,217,150,0.20)' },
          '100%': { backgroundColor: 'transparent' },
        },
        flashDown: {
          '0%': { backgroundColor: 'rgba(255,95,109,0.20)' },
          '100%': { backgroundColor: 'transparent' },
        },
        pulseSoft: {
          '0%,100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        flashUp: 'flashUp 900ms ease-out',
        flashDown: 'flashDown 900ms ease-out',
        pulseSoft: 'pulseSoft 2.4s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
