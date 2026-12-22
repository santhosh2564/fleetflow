import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) =>
        value.startsWith('/') || value.startsWith('http://') || value.startsWith('https://'),
      { message: 'VITE_API_URL must be an absolute http(s) URL or a relative /path.' },
    )
    .default('/api'),
});

const parsedEnv = envSchema.safeParse({
  VITE_API_URL: import.meta.env.VITE_API_URL || undefined,
});

if (!parsedEnv.success) {
  console.error('Invalid frontend environment configuration:', parsedEnv.error.flatten());
  throw new Error('Invalid frontend environment configuration. Check VITE_API_URL.');
}

export const env = {
  apiBaseUrl: parsedEnv.data.VITE_API_URL.replace(/\/+$/, ''),
} as const;
