import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 15_000,
    env: {
      NODE_ENV: 'test',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/middleware/authenticate.ts',
        'src/middleware/authorize.ts',
        'src/middleware/noStore.ts',
        'src/middleware/rateLimiter.ts',
        'src/utils/fare.ts',
        'src/utils/jwt.ts',
        'src/utils/rideLifecycle.ts',
        'src/modules/admin/**/*.ts',
        'src/modules/auth/**/*.ts',
        'src/modules/rides/**/*.ts',
      ],
      exclude: [
        'src/modules/admin/index.ts',
        'src/modules/auth/index.ts',
        'src/modules/rides/index.ts',
      ],
    },
  },
});
