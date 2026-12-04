/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Colores Zero Two (legacy)
        'zero-two-pink': '#ff69b4',
        'zero-two-purple': '#8a2be2',
        'zero-two-green': '#00ff9d',
        'zero-two-red': '#dc143c',
        // Colores Agenda Miha
        mint: {
          DEFAULT: '#7FEFBD',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#7FEFBD',
          400: '#5EE6A8',
          500: '#3DD68C',
        },
        lilac: {
          DEFAULT: '#C084FC',
          100: '#F3E8FF',
          200: '#E9D5FF',
          300: '#C084FC',
          400: '#A855F7',
          500: '#9333EA',
        },
        rosa: {
          DEFAULT: '#F472B6',
          100: '#FCE7F3',
          200: '#FBCFE8',
          300: '#F9A8D4',
          400: '#F472B6',
          500: '#EC4899',
        },
        dark: '#0F0A1A',
      },
      fontFamily: {
        'poppins': ['Poppins', 'sans-serif'],
        'orbitron': ['Orbitron', 'sans-serif'],
        'quicksand': ['Quicksand', 'sans-serif'],
        'rajdhani': ['Rajdhani', 'sans-serif'],
        'caveat': ['Caveat', 'cursive'],
        'dancing': ['Dancing Script', 'cursive'],
      },
      backgroundImage: {
        'strelizia-gradient': 'radial-gradient(circle at 20% 50%, #1a0a2e 0%, #0a0a1a 50%, #000000 100%)',
        'dark-gradient': 'linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%)',
        'miha-gradient': 'radial-gradient(circle at 20% 30%, #0F0A1A 0%, #1a0a2e 50%, #0F0A1A 100%)',
      },
      animation: {
        'aurora-rotate': 'aurora-rotate 6s linear infinite',
        'aurora-rotate-reverse': 'aurora-rotate-reverse 8s linear infinite',
        'float': 'float 4s ease-in-out infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'heartbeat': 'heartbeat 2s ease-in-out infinite',
        'spin-slow': 'spin-slow 12s linear infinite',
      },
      keyframes: {
        'aurora-rotate': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'aurora-rotate-reverse': {
          '0%': { transform: 'rotate(360deg)' },
          '100%': { transform: 'rotate(0deg)' },
        },
        'float': {
          '0%': { transform: 'translateY(0) scale(1)', opacity: '0' },
          '10%': { opacity: '0.7' },
          '90%': { opacity: '0.5' },
          '100%': { transform: 'translateY(-100vh) scale(0.5)', opacity: '0' },
        },
        'heartbeat': {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.03)' },
        },
        'spin-slow': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
    },
  },
  plugins: [
    // Clase glassmorphism personalizada
    function({ addComponents }) {
      addComponents({
        '.glassmorphism': {
          'background': 'rgba(255, 255, 255, 0.05)',
          'backdrop-filter': 'blur(20px)',
          '-webkit-backdrop-filter': 'blur(20px)',
          'border': '1px solid rgba(255, 255, 255, 0.1)',
          'border-radius': '1.5rem',
          'box-shadow': '0 8px 32px rgba(0, 0, 0, 0.3), 0 0 25px rgba(244, 114, 182, 0.1)',
        },
      });
    },
  ],
};
