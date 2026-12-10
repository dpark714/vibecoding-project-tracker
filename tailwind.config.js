/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Tweak in M6 (tag-style) and M8 (due-tint)
        feature: '#10B981', // emerald
        bug: '#DC2626',     // crimson
        // DESIGN.md §2 brand palette
        brand: { primary: '#4A42DB', accent: '#0F766E' },
        surface: { page: '#F7F7F8', card: '#FFFFFF' },
        ink: { primary: '#18181B', muted: '#6B6B76' },
      },
    },
  },
  plugins: [],
};
