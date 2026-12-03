import { z } from 'zod';

const authEnvironmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JWT_ACCESS_SECRET: z.string().min(32).default('caterly-local-access-secret-not-for-production'),
  JWT_REFRESH_SECRET: z.string().min(32).default('caterly-local-refresh-secret-not-for-production'),
  OTP_HMAC_SECRET: z.string().min(32).default('caterly-local-otp-secret-not-for-production'),
  JWT_ACCESS_EXPIRATION_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  JWT_REFRESH_EXPIRATION_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  OTP_EXPIRY_SECONDS: z.coerce.number().int().min(30).max(600).default(300),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(1).max(300).default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  OTP_PROVIDER: z.enum(['development', 'twilio']).default('development'),
  OTP_DEV_CODE: z.string().regex(/^\d{6}$/).optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),
  TWILIO_MESSAGING_SERVICE_SID: z.string().optional(),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production') {
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'OTP_HMAC_SECRET'] as const) {
      if (env[key].startsWith('caterly-') || env[key].toLowerCase().includes('dev_')) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'A production secret is required' });
      }
    }
    if (env.OTP_PROVIDER !== 'twilio' || env.OTP_DEV_CODE) {
      ctx.addIssue({ code: 'custom', path: ['OTP_PROVIDER'], message: 'Production requires live OTP delivery' });
    }
    if (new Set([env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET, env.OTP_HMAC_SECRET]).size !== 3) {
      ctx.addIssue({ code: 'custom', path: ['OTP_HMAC_SECRET'], message: 'Authentication secrets must be distinct' });
    }
  }
  if (env.OTP_PROVIDER === 'twilio') {
    if (!/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID ?? '')) {
      ctx.addIssue({ code: 'custom', path: ['TWILIO_ACCOUNT_SID'], message: 'A valid account SID is required' });
    }
    if (!env.TWILIO_AUTH_TOKEN || !(env.TWILIO_PHONE_NUMBER || env.TWILIO_MESSAGING_SERVICE_SID)) {
      ctx.addIssue({ code: 'custom', path: ['TWILIO_AUTH_TOKEN'], message: 'Twilio credentials and a sender are required' });
    }
  }
});

export const AUTH_CONFIG = Symbol('AUTH_CONFIG');
export type AuthConfig = z.infer<typeof authEnvironmentSchema>;

export function authConfig(): AuthConfig {
  const result = authEnvironmentSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid authentication configuration: ${result.error.issues.map((issue) => issue.path.join('.')).join(', ')}`);
  }
  return result.data;
}
