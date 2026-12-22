import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required.')
    .max(254, 'Email must not exceed 254 characters.')
    .pipe(z.email({ error: 'Please enter a valid email address.' })),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(128, 'Password must not exceed 128 characters.'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
