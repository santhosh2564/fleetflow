import { z } from 'zod';

export const loginBodySchema = z
  .object({
    email: z
      .string({ error: 'Email is required.' })
      .trim()
      .min(1, 'Email is required.')
      .max(254, 'Email must not exceed 254 characters.')
      .pipe(z.email({ error: 'Please enter a valid email address.' }))
      .transform((value) => value.toLowerCase()),
    password: z
      .string({ error: 'Password is required.' })
      .min(1, 'Password is required.')
      .max(128, 'Password must not exceed 128 characters.'),
  })
  .strict();

export type LoginInput = z.infer<typeof loginBodySchema>;

export const authValidators = {
  loginBodySchema,
};
