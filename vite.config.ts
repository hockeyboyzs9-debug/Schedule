import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  plugins: [react()],
  server: { host: true },
  test: { include: ['src/**/*.test.ts'] },
}) as never);
