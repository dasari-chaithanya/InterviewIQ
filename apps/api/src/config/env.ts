import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const DEV_PLACEHOLDER_SECRETS = new Set([
  'supersecretjwtkey',
  'supersecretjwtrefreshkey',
  'replace_with_a_long_random_secret',
  'replace_with_a_long_random_refresh_secret',
  'local_development_only_access_token_secret',
  'local_development_only_refresh_token_secret',
  'secret',
  'password',
  'changeme',
]);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('8000').transform((val) => parseInt(val, 10)),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().optional(),
  OPENAI_MODEL: z.string().optional(),
  AI_PROVIDER: z.enum(['ollama', 'openai']).default('ollama'),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('qwen2.5:3b-instruct'),
  OLLAMA_TIMEOUT_MS: z.string().default('300000').transform((v) => parseInt(v, 10)),
  OLLAMA_MAX_RETRIES: z.string().default('1').transform((v) => parseInt(v, 10)),
  STT_PROVIDER: z.enum(['local', 'disabled']).default('local'),
  STT_BASE_URL: z.string().default('http://localhost:8001'),
  STT_MODEL: z.string().default('small'),
  STT_LANGUAGE: z.string().default('en'),
  STT_TIMEOUT_MS: z.string().default('120000').transform((v) => parseInt(v, 10)),
  STT_MAX_AUDIO_MB: z.string().default('25').transform((v) => parseInt(v, 10)),
  TTS_PROVIDER: z.enum(['local', 'disabled']).default('local'),
  TTS_BASE_URL: z.string().default('http://localhost:8002'),
  TTS_MODEL: z.string().default('en_US-lessac-medium'),
  TTS_TIMEOUT_MS: z.string().default('30000').transform((v) => parseInt(v, 10)),
  TTS_MAX_CHARS: z.string().default('2000').transform((v) => parseInt(v, 10)),
  /** Containers that may run at once for Run, and the same number again for Submit. */
  CODE_RUNNER_CONCURRENCY: z.string().default('2').transform((v) => parseInt(v, 10)).pipe(z.number().int().min(1)),
  STORAGE_PROVIDER: z.enum(['LOCAL', 'S3']).default('LOCAL'),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  AWS_BUCKET_NAME: z.string().optional(),
  AWS_S3_PREFIX: z.string().default('uploads'),
  AWS_SIGNED_URL_EXPIRATION: z.string().default('3600').transform(Number),
  // JWT secrets — min 32 chars enforced
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  PASSWORD_RESET_URL: z.string().default('http://localhost:3000/reset-password'),
  EMAIL_VERIFY_URL: z.string().default('http://localhost:3000/verify-email'),
  // Email delivery (optional — configure for production)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional().transform((v) => (v ? parseInt(v, 10) : undefined)),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  CUSTOM_DEGREE_PROMOTION_THRESHOLD: z.string().default('5').transform((v) => parseInt(v, 10)),
}).superRefine((data, ctx) => {
  // S3 requirements
  if (data.STORAGE_PROVIDER === 'S3') {
    if (!data.AWS_REGION) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'AWS_REGION is required when STORAGE_PROVIDER is S3', path: ['AWS_REGION'] });
    if (!data.AWS_ACCESS_KEY_ID) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'AWS_ACCESS_KEY_ID is required when STORAGE_PROVIDER is S3', path: ['AWS_ACCESS_KEY_ID'] });
    if (!data.AWS_SECRET_ACCESS_KEY) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'AWS_SECRET_ACCESS_KEY is required when STORAGE_PROVIDER is S3', path: ['AWS_SECRET_ACCESS_KEY'] });
    if (!data.AWS_S3_BUCKET && !data.AWS_BUCKET_NAME) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'AWS_S3_BUCKET is required when STORAGE_PROVIDER is S3', path: ['AWS_S3_BUCKET'] });
  }

  // Production hardening
  if (data.NODE_ENV === 'production') {
    if (DEV_PLACEHOLDER_SECRETS.has(data.JWT_SECRET)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'JWT_SECRET must not use a development placeholder in production', path: ['JWT_SECRET'] });
    }
    if (DEV_PLACEHOLDER_SECRETS.has(data.JWT_REFRESH_SECRET)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'JWT_REFRESH_SECRET must not use a development placeholder in production', path: ['JWT_REFRESH_SECRET'] });
    }
    if (data.GOOGLE_CLIENT_ID && !data.GOOGLE_CLIENT_SECRET) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'GOOGLE_CLIENT_SECRET is required when GOOGLE_CLIENT_ID is set in production', path: ['GOOGLE_CLIENT_SECRET'] });
    }
    if (!data.CORS_ORIGIN || data.CORS_ORIGIN === 'http://localhost:3000') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'CORS_ORIGIN must be set to your production domain in production', path: ['CORS_ORIGIN'] });
    }
  }
});

const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error('❌ Invalid environment variables:', JSON.stringify(parseResult.error.format(), null, 2));
  process.exit(1);
}

export const env = parseResult.data;
