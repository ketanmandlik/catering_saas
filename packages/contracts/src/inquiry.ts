import { z } from 'zod';
import { PhoneSchema } from './auth';

export const PublicInquirySchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: PhoneSchema,
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' }),
  eventTimeSlot: z.enum(['BREAKFAST', 'LUNCH', 'HIGH_TEA', 'DINNER', 'FULL_DAY']).default('LUNCH'),
  eventType: z.string().min(2).max(50),
  guestCount: z.number().int().positive().min(10).max(50000),
  venueCity: z.string().min(2).max(100),
  menuPreference: z.string().max(500).optional(),
  notes: z.string().max(1000).optional(),
  consent: z.boolean().refine((val) => val === true, {
    message: 'Customer consent is required to submit an inquiry',
  }),
});

export const ConvertInquirySchema = z.object({
  advancePaymentAmount: z.number().nonnegative().default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE']).default('UPI'),
  paymentReference: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
});

export type PublicInquiryDto = z.infer<typeof PublicInquirySchema>;
export type ConvertInquiryDto = z.infer<typeof ConvertInquirySchema>;

