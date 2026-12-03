// Used by `npm run test:sos` and the .kiro/hooks/auto-test-sos.json hook.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/sos*.test.ts', 'src/**/SOS*.test.ts', 'src/**/siren*.test.ts'],
  },
});
