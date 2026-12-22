import 'dotenv/config';
import { z } from 'zod';

const DURATION_PATTERN = /^[1-9]\d*(s|m|h|d)$/;
const PLACEHOLDER_SECRET_PATTERN =
  /(change[-_]?me|your[-_]?secret|replace[-_]?with|dev[-_]?secret|example|placeholder|secret123)/i;

function isValidHttpOrigin(value: string): boolean {
  if (value === '*' || value.endsWith('/')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.pathname === '/' &&
      parsed.search === '' &&
      parsed.hash === ''
    );
  } catch {
    return false;
  }
}

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z
      .string({ error: 'DATABASE_URL is required.' })
      .trim()
      .min(1, 'DATABASE_URL is required.')
      .refine(
        (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
        'DATABASE_URL must be a PostgreSQL connection string (postgresql:// or postgres://).',
      ),
    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required.' })
      .trim()
      .min(32, 'JWT_SECRET must be at least 32 characters long.'),
    JWT_EXPIRES_IN: z
      .string()
      .trim()
      .regex(
        DURATION_PATTERN,
        'JWT_EXPIRES_IN must be a positive duration such as 15m, 1h, 24h, or 7d.',
      )
      .default('1h'),
    CLIENT_URL: z.string().trim().optional(),
    JSON_BODY_LIMIT: z.string().trim().min(1).default('100kb'),
    TRUST_PROXY: z
      .enum(['true', 'false', '1', '0'])
      .optional()
      .transform((value) => value === 'true' || value === '1'),
    BCRYPT_SALT_ROUNDS: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.coerce.number().int().min(10).max(14).default(10),
    ),
    BASE_FARE_CENTS: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.coerce.number().int().min(0).max(10_000_000).default(5000),
    ),
    PER_KM_RATE_CENTS: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.coerce.number().int().min(0).max(10_000_000).default(1500),
    ),
  })
  .superRefine((data, ctx) => {
    const isProduction = data.NODE_ENV === 'production';

    if (isProduction && !data.CLIENT_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL must be explicitly set in production (e.g., https://app.example.com).',
      });
    }

    if (isProduction && PLACEHOLDER_SECRET_PATTERN.test(data.JWT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message:
          'JWT_SECRET appears to be a placeholder value. Generate a cryptographically random secret for production.',
      });
    }

    const effectiveClientUrl = data.CLIENT_URL || (isProduction ? '' : 'http://localhost:5173');
    if (effectiveClientUrl) {
      const origins = effectiveClientUrl
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

      if (origins.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL must contain at least one valid origin URL.',
        });
      }

      for (const origin of origins) {
        if (!isValidHttpOrigin(origin)) {
          ctx.addIssue({
            code: 'custom',
            path: ['CLIENT_URL'],
            message:
              'Each CLIENT_URL origin must be a valid http(s) origin without trailing slash, path, or wildcard (*).',
          });
          break;
        }
      }
    }
  });

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid backend environment configuration. Startup aborted:');
  // Format issue paths and messages without echoing secret values.
  for (const issue of parsed.error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : 'ENV';
    console.error(`  - ${key}: ${issue.message}`);
  }
  console.error('Copy backend/.env.example to backend/.env and set the required values.');
  process.exit(1);
}

const rawClientUrl = parsed.data.CLIENT_URL || 'http://localhost:5173';
const corsOrigins = rawClientUrl
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: parsed.data.NODE_ENV,
  isDevelopment: parsed.data.NODE_ENV === 'development',
  isTest: parsed.data.NODE_ENV === 'test',
  isProduction: parsed.data.NODE_ENV === 'production',
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  jwtExpiresIn: parsed.data.JWT_EXPIRES_IN,
  clientUrl: rawClientUrl,
  corsOrigins,
  jsonBodyLimit: parsed.data.JSON_BODY_LIMIT,
  trustProxy: parsed.data.TRUST_PROXY,
  bcryptSaltRounds: parsed.data.BCRYPT_SALT_ROUNDS,
  baseFareCents: parsed.data.BASE_FARE_CENTS,
  perKmRateCents: parsed.data.PER_KM_RATE_CENTS,
} as const;
