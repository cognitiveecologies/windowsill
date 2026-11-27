import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Deliberately not the same var as API_PORT below — Vite gets PORT, Express
// gets API_PORT, and the two colliding is a maddening failure mode to debug.
const API_PORT = Number(process.env.API_PORT ?? 5878);

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.PORT ?? 5873),
    host: true, // reachable from a phone on the same Wi-Fi
    proxy: { '/api': `http://localhost:${API_PORT}` },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
