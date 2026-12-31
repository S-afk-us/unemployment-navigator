/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4F8',
          100: '#DCE5EF',
          200: '#BACBE0',
          300: '#8DA9CA',
          400: '#5C81AD',
          500: '#355D8D',
          600: '#244670',
          700: '#1E3A5F',
          800: '#162C49',
          900: '#0F1F35',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 31, 53, 0.05), 0 1px 2px -1px rgba(15, 31, 53, 0.04)',
        elevated: '0 10px 25px -5px rgba(15, 31, 53, 0.08), 0 4px 10px -6px rgba(15, 31, 53, 0.04)',
      },
    },
  },
  plugins: [],
}
