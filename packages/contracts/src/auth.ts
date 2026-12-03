import { z } from 'zod';
import { SUPPORTED_LANGUAGES, UserRole } from './enums';

/**
 * Normalizes and validates Indian E.164 phone numbers (+91...)
 */
export const PhoneSchema = z
  .string()
  .trim()
  .transform((val) => {
    // Strip formatting characters before normalizing the phone.
    const cleaned = val.replace(/[\s.()-]/g, '');
    if (cleaned.startsWith('+')) {
      return cleaned;
    }
    if (cleaned.startsWith('0')) {
      return `+91${cleaned.slice(1)}`;
    }
    if (cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    return cleaned;
  })
  .refine((val) => /^\+91[6-9]\d{9}$/.test(val), {
    message: 'Must be a valid 10-digit Indian mobile number',
  });

export const OtpRequestSchema = z.object({
  phone: PhoneSchema,
});

export const OtpVerifySchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/, { message: 'OTP must be exactly 6 digits' }),
});

export const TenantRegistrationSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  ownerFullName: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100).default('Maharashtra'),
  contactPhone: PhoneSchema,
});

export const UserPreferencesSchema = z.object({
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES),
});

export const InviteTeamMemberSchema = z.object({
  phone: PhoneSchema,
  role: z.nativeEnum(UserRole).default(UserRole.STAFF),
});

export type OtpRequestDto = z.infer<typeof OtpRequestSchema>;
export type OtpVerifyDto = z.infer<typeof OtpVerifySchema>;
export type TenantRegistrationDto = z.infer<typeof TenantRegistrationSchema>;
export type UserPreferencesDto = z.infer<typeof UserPreferencesSchema>;
export type InviteTeamMemberDto = z.infer<typeof InviteTeamMemberSchema>;

