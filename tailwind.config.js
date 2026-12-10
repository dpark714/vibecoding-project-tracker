/** @type {import('tailwindcss').Config} */

// Themed colors come from CSS variables (src/index.css) so a theme switch is one attribute.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const zinc = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((k) => [k, v(`zinc-${k}`)]),
);

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // DESIGN.md §3 typography
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Geist', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        // DESIGN.md §2 task type (M6 tag-style) — same in every theme
        feature: '#0091FF', // type-feature
        bug: '#E5484D',     // type-bug
        // DESIGN.md §2 brand palette — themed
        brand: { primary: v('brand-primary'), accent: v('brand-accent') },
        surface: { page: v('surface-page'), card: v('surface-card'), sidebar: v('surface-sidebar') },
        ink: { primary: v('ink-primary'), muted: v('ink-muted') },
        zinc,
        // Due-state card backgrounds and chip text — themed for contrast
        tint: { warning: v('tint-warning'), overdue: v('tint-overdue') },
        chip: { safe: v('chip-safe'), warning: v('chip-warning'), overdue: v('chip-overdue') },
        // DESIGN.md §2 due-date states (M8 due-tint) — same in every theme
        due: { safe: '#30A46C', warning: '#F5A524', overdue: '#CE2C31', neutral: '#A1A1AA' },
      },
    },
  },
  plugins: [],
};
