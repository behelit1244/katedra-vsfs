/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        paper: {
          DEFAULT: 'var(--bg-canvas)',
          card: 'var(--bg-surface)',
          subtle: 'var(--bg-elevated)',
          border: 'var(--border-subtle)',
        },
        ink: {
          DEFAULT: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          faint: 'var(--text-tertiary)',
        },
        law: {
          DEFAULT: '#8B2635',
          soft: 'var(--law-soft)',
        },
        accounting: {
          DEFAULT: '#146C53',
          soft: 'var(--accounting-soft)',
        },
        economics: {
          DEFAULT: '#1D4ED8',
          soft: 'var(--economics-soft)',
        },
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(26, 25, 23, 0.04), 0 4px 16px rgba(26, 25, 23, 0.04)',
        popover: '0 12px 36px rgba(15, 18, 25, 0.16), 0 2px 6px rgba(15, 18, 25, 0.08)',
      },
    },
  },
  plugins: [],
};
