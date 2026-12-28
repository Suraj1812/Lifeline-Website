// The Tailwind theme the SPA configures inline in index.html (`tailwind.config = {...}`), copied so the
// site chrome compiles with the same tokens. blog/tests/siteChrome.test.ts fails if the two drift apart.
module.exports = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#F7FAF8',
          primary: '#2D8B6F',
          primaryDark: '#1F6B55',
          primaryLight: '#E8F5F0',
          secondary: '#E8B44D',
          secondaryLight: '#FFF8E7',
          text: '#1A2F35',
          textLight: '#5F7A7D',
          card: '#FFFFFF',
          accent: '#7BC7B3',
        },
        dark: {
          bg: '#0F1419',
          bgSecondary: '#1A2027',
          bgTertiary: '#242D35',
          text: '#E8ECEF',
          textLight: '#8B9BAB',
          card: '#1F2937',
          border: '#2D3748',
          primaryLight: '#1F3D35',
          secondaryLight: '#3D3525',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        serif: ['"Playfair Display"', 'serif'],
        ethiopic: ['"Noto Sans Ethiopic"', 'sans-serif'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
};
