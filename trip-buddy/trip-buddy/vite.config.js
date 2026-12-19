import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' makes the build work from any GitHub Pages sub-path
// (e.g. https://you.github.io/trip-buddy/). Routing uses HashRouter, so
// refreshing any page never 404s on Pages.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
