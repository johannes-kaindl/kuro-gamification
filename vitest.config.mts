import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Die Fachtests der App laufen in obsidian-kit (`tests/apps/kuro-gamification/`); hier stehen Verdrahtung und die ausgelieferten Dateien (Packs, Manifest, LICENSE).
export default defineConfig({
  test: { environment: 'node', include: ['tests/*.test.ts'] },
  resolve: {
    alias: {
      // Mock-Alias gehört in vitest, NIE in tsconfig.json (PROF-OBS-08).
      obsidian: fileURLToPath(new URL('./tests/__mocks__/obsidian.ts', import.meta.url)),
    },
  },
});
