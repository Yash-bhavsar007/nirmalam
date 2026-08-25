/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#168A45',
          dark: '#127339',
          light: '#EAF7EE',
          hover: '#13793c',
        },
        dark: {
          DEFAULT: '#09252A',
          header: '#09252A',
          surface: '#0d3239',
          light: '#14434c',
        },
        bgLight: '#F8FAFC',
        cardBg: '#FFFFFF',
        brand: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          200: '#BBF7D0',
          300: '#86EFAC',
          400: '#4ADE80',
          500: '#168A45',
          600: '#127339',
          700: '#0E5C2D',
          800: '#0A4421',
          900: '#062C15',
        }
      },
      boxShadow: {
        'xs': '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        'soft': '0 2px 10px rgba(0, 0, 0, 0.03), 0 1px 3px rgba(0, 0, 0, 0.02)',
        'card': '0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.02)',
        'dropdown': '0 12px 30px -4px rgba(0, 0, 0, 0.08), 0 4px 10px -2px rgba(0, 0, 0, 0.04)',
        'glow-primary': '0 0 20px -3px rgba(22, 138, 69, 0.35)',
        'glow-soft': '0 10px 30px -10px rgba(22, 138, 69, 0.12)',
      },
      borderRadius: {
        'custom': '12px',
        'xl': '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      fontFamily: {
        sans: ['Poppins', 'Arial', 'sans-serif'],
        heading: ['Poppins', 'Arial', 'sans-serif'],
        poppins: ['Poppins', 'Arial', 'sans-serif'],
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.6s ease-out forwards',
        'pulse-glow': 'pulseGlow 2s infinite',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 15px -3px rgba(22, 138, 69, 0.3)' },
          '50%': { opacity: '0.85', boxShadow: '0 0 25px 2px rgba(22, 138, 69, 0.5)' },
        }
      }
    },
  },
  plugins: [],
}
