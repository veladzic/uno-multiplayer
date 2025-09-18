import { z } from 'zod';

const envSchema = z.object({
  PORT: z
    .string()
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value) && value > 0, 'PORT must be a positive number')
    .catch(4000),
  CLIENT_ORIGIN: z.string().optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development')
});

export const env = envSchema.parse(process.env);

