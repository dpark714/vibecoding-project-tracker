/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // DESIGN.md §2 task type (M6 tag-style)
        feature: '#0091FF', // type-feature
        bug: '#E5484D',     // type-bug
        // DESIGN.md §2 brand palette
        brand: { primary: '#4A42DB', accent: '#0F766E' },
        surface: { page: '#F7F7F8', card: '#FFFFFF' },
        ink: { primary: '#18181B', muted: '#6B6B76' },
      },
    },
  },
  plugins: [],
};
