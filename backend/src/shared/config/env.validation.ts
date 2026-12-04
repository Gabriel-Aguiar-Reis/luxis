import { z } from 'zod'

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production', 'spec']),
  DATABASE_URL: z.string().url().optional(),
  PORT: z.coerce.number().default(3000),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRATION_TIME: z.string().optional(),
  AUTH_COOKIE_NAME: z.string().optional(),
  LOG_RULES: z.string().optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .optional(),
  CORS_ORIGINS: z.string().optional(),
  THROTTLE_TTL: z.string().transform(Number).optional(),
  THROTTLE_LIMIT: z.string().transform(Number).optional(),
  AUTH_THROTTLE_LIMIT: z.string().transform(Number).optional(),
  CACHE_TTL: z.string().transform(Number).optional(),
  CACHE_MAX: z.string().transform(Number).optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  DB_HOST: z.string().optional(),
  DB_PORT: z.string().transform(Number).optional(),
  DB_USER: z.string().optional(),
  DB_PASSWORD: z.string().optional(),
  DB_SYNCHRONIZE: z.enum(['true', 'false']).optional(),
  DB_NAME: z.string().optional(),
  SUPERUSER_NAME: z.string().optional(),
  SUPERUSER_SURNAME: z.string().optional(),
  SUPERUSER_EMAIL: z.string().email().optional(),
  SUPERUSER_PASSWORD: z.string().optional(),
  SUPERUSER_PHONE: z.string().optional(),
  EMAIL_USER: z.string().optional(),
  EMAIL_PASSWORD: z.string().optional(),
  EMAIL_HOST: z.string().optional(),
  EMAIL_PORT: z.string().transform(Number).optional(),
  EMAIL_RESET_PASSWORD_URL: z.string().url().optional(),
  MAILERSEND_API_KEY: z.string().optional(),
  MAILERSEND_API_URL: z.string().url().optional(),
  CLOUDINARY_UPLOAD_PREFIX: z.string().url().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_PROVIDER: z.enum(['mailersend', 'ses', 'log']).optional(),
  SES_CONFIGURATION_SET: z.string().optional(),
  AWS_REGION: z.string().optional()
})

export type EnvVars = z.infer<typeof envSchema>

export function validateEnv(raw: Record<string, unknown>): EnvVars {
  const parsed = envSchema.safeParse(raw)

  if (!parsed.success) {
    console.error('[❌] Invalid environment variables:')
    console.error(parsed.error.format())
    process.exit(1)
  }

  return parsed.data
}
