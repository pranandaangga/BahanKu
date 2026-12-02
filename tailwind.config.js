/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        warm: {
          50: '#FAF8F5',
          100: '#F4EFEA',
          200: '#E8DFD5',
          300: '#D5C5B5',
          800: '#2C2723',
          900: '#1C1917',
        },
        culinary: {
          primary: '#E05A2B',
          primaryDark: '#B8431A',
          primaryLight: '#FFF4EE',
          available: '#15803D',
          availableBg: '#DCFCE7',
          missing: '#B45309',
          missingBg: '#FEF3C7',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
