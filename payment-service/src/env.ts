import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive(),

  DATABASE_HOST: z.string().min(1),
  DATABASE_PORT: z.coerce.number().int().positive(),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string().min(1),
  DATABASE_NAME: z.string().min(1),

  RABBITMQ_URL: z.string().trim().min(1), 
  AMQP_EXCHANGE: z.string().min(1),
  AMQP_QUEUE_NOTIFICATIONS: z.string().min(1),

  CONFIRM_DELAY_MS: z.coerce.number().int().nonnegative(),

  DEFAULT_CURRENCY: z.string().min(3).max(8),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error(z.flattenError(parsed.error).fieldErrors);
    throw new Error('Invalid environment variables');
  }

  return parsed.data;
}

