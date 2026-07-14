import { z } from 'zod';

/**
 * Zod schema for environment variables. Validated at boot — the process
 * refuses to start with missing/invalid values. Strict-fail is preferred
 * over a soft warning so misconfig never reaches a request.
 */
const NodeEnv = z.enum(['development', 'uat', 'production', 'test']);
const Expiry = z.string().regex(/^\d+[smhd]$/, 'Expected format: <number><s|m|h|d>');

const envSchema = z.object({
  NODE_ENV: NodeEnv.default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  PASETO_PRIVATE_KEY: z.string().min(1, 'PASETO_PRIVATE_KEY is required (base64)'),
  PASETO_PUBLIC_KEY: z.string().min(1, 'PASETO_PUBLIC_KEY is required (base64)'),
  PASETO_KEY_ID: z.string().default('v1'),
  PASETO_ACCESS_EXPIRY: Expiry.default('15m'),
  REFRESH_TOKEN_EXPIRY: Expiry.default('7d'),

  CORS_ORIGIN: z
    .string()
    .min(1)
    .refine(
      (s) =>
        s
          .split(',')
          .map((o) => o.trim())
          .every((o) => o.length > 0 && !o.includes('*')),
      'CORS_ORIGIN must be a comma-separated allow-list with no wildcards',
    ),
  RATE_LIMIT_TTL: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),

  DISCORD_WEBHOOK_URL: z
    .string()
    .url()
    .optional()
    .or(z.literal('').transform(() => undefined)),

  UPLOAD_DIR: z.string().default('./uploads'),
  UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  UPLOAD_ALLOWED_MIME: z
    .string()
    .default(
      'application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    .transform((s) =>
      s
        .split(',')
        .map((m) => m.trim().toLowerCase())
        .filter(Boolean),
    ),

  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
