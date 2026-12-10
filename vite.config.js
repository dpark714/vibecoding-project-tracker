import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { duckApi } from './server/duckApi.js';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // OLLAMA_* settings stay on the server: no VITE_ prefix, so they never reach the browser.
  const env = loadEnv(mode, process.cwd(), 'OLLAMA_');
  return {
    plugins: [react(), duckApi(env)],
  };
});
