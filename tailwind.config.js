/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cb: {
          bg: 'var(--bg-primary)',
          surface: 'var(--bg-surface)',
          panel: 'var(--bg-panel)',
          hover: 'var(--bg-hover)',
          border: 'var(--border-color)',
          text: 'var(--text-primary)',
          muted: 'var(--text-muted)',
          green: '#81b64c',
          'green-dark': '#5d8a32',
          'green-hover': '#96c95b',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Segoe UI"', 'Montserrat', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'monospace'],
      },
    },
  },
  plugins: [],
};
