/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0b0f14',
          900: '#11161d',
          800: '#161d26',
          700: '#1e2733',
          600: '#2a3644',
        },
        accent: {
          DEFAULT: '#4f9cf9',
          soft: '#1d3b5c',
        },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Noto Sans SC', 'sans-serif'],
      },
    },
  },
  plugins: [],
}