module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'zero-two-pink': '#ff69b4',
        'zero-two-purple': '#8a2be2',
        'zero-two-green': '#00ff9d',
        'zero-two-red': '#dc143c',
      },
      fontFamily: {
        'poppins': ['Poppins', 'sans-serif'],
        'orbitron': ['Orbitron', 'sans-serif'],
        'quicksand': ['Quicksand', 'sans-serif'],
        'rajdhani': ['Rajdhani', 'sans-serif'],
      },
      backgroundImage: {
        'strelizia-gradient': 'radial-gradient(circle at 20% 50%, #1a0a2e 0%, #0a0a1a 50%, #000000 100%)',
        'dark-gradient': 'linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%)',
      },
      animation: {
        'aurora-rotate': 'aurora-rotate 6s linear infinite',
        'float': 'float 4s ease-in-out infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
      keyframes: {
        'aurora-rotate': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'float': {
          '0%': { transform: 'translateY(0) scale(1)', opacity: '0' },
          '10%': { opacity: '0.7' },
          '90%': { opacity: '0.5' },
          '100%': { transform: 'translateY(-100vh) scale(0.5)', opacity: '0' },
        },
      },
    },
  },
  plugins: [],
}
