import { z } from 'zod';

export const QuotationLineSchema = z.object({
  description: z.string().min(2).max(200),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
});

export const CreateQuotationSchema = z.object({
  perPlateRate: z.number().positive(),
  guestCount: z.number().int().positive(),
  packageId: z.string().uuid().optional(),
  addOns: z.array(QuotationLineSchema).default([]),
  discountAmount: z.number().nonnegative().default(0),
  taxRatePercentage: z.number().nonnegative().default(5.0), // 5% GST catering standard
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  termsAndConditions: z.string().max(2000).optional(),
});

export type CreateQuotationDto = z.infer<typeof CreateQuotationSchema>;
export type QuotationLineDto = z.infer<typeof QuotationLineSchema>;

