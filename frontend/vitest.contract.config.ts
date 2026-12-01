import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Cross-package gate; run after building backend/. Frontend's standalone unit
// suite and production build have no dependency on a backend checkout.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['tests/integration/**/*.test.mjs'] },
});
