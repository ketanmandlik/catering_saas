import { DietaryType, PaymentMethod, PaymentType, PhoneSchema } from '@caterly/contracts';
import { z } from 'zod';

export const uuid = z.string().uuid();
export const paise = z.number().int().min(0).max(999999999999);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const calendar = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(calendar.getTime()) && calendar.toISOString().slice(0, 10) === value;
});
export const label = (length: number) => z.string().trim().min(1).max(length);
const optional = (length: number) => z.string().trim().max(length).transform((value) => value || null).nullable().default(null);
export const paging = z.object({ search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const businessInput = z.object({
  name: label(150), city: label(100), state: label(100), contactPhone: PhoneSchema,
  tagLine: optional(200), description: optional(3000), serviceAreas: z.string().trim().max(500).default(''),
  whatsapp: PhoneSchema.nullable().default(null), showPrices: z.boolean().default(false), published: z.boolean().default(false),
});
export const customerInput = z.object({
  name: label(120), phone: PhoneSchema, email: z.string().trim().email().max(255).nullable().default(null),
  notes: optional(2000), archived: z.boolean().default(false),
});
export const categoryInput = z.object({ name: label(80), archived: z.boolean().default(false) });
export const itemInput = z.object({
  categoryId: uuid, name: label(120), description: optional(600), dietaryType: z.nativeEnum(DietaryType),
  pricePaise: paise, isAddOn: z.boolean().default(false), archived: z.boolean().default(false),
});
export const packageInput = z.object({
  name: label(120), description: optional(600), pricePaise: paise, isPublic: z.boolean().default(false),
  itemIds: z.array(uuid).max(100).refine((ids) => new Set(ids).size === ids.length).default([]),
  archived: z.boolean().default(false),
});

export const eventFields = z.object({
  eventDate: date, eventType: label(80), guestCount: z.number().int().min(1).max(100000),
  timeSlot: optional(40), venue: optional(200), notes: optional(2000), packageId: uuid.nullable().default(null),
});
export const inquiryInput = eventFields.extend({
  customerId: uuid, source: z.enum(['PHONE', 'WHATSAPP', 'WALK_IN', 'REFERRAL']),
});
export const publicInquiryInput = eventFields.extend({
  name: label(120), phone: PhoneSchema, consent: z.literal(true),
  source: z.enum(['WEB', 'QR', 'WHATSAPP']).default('WEB'),
  website: z.string().max(200).default(''),
});
export const quoteInput = z.object({
  packageId: uuid.nullable().default(null),
  guestCount: z.number().int().min(1).max(100000),
  unitPaise: paise.optional(),
  addOns: z.array(z.object({ itemId: uuid, quantity: z.number().int().min(1).max(100000) })).max(30).default([]),
  charges: z.array(z.object({ label: label(100), amountPaise: paise })).max(20).default([]),
  discountPaise: paise.default(0), taxBps: z.number().int().min(0).max(10000).default(0),
  validUntil: date, terms: optional(1000),
});
export const paymentInput = z.object({
  amountPaise: paise.refine((amount) => amount > 0), paymentType: z.nativeEnum(PaymentType),
  method: z.nativeEnum(PaymentMethod), reference: optional(120), notes: optional(1000),
  subtractAdjustment: z.boolean().default(false),
});
export const confirmationInput = z.object({
  quoteId: uuid.optional(), totalPaise: paise.optional(), advance: paymentInput.optional(),
}).refine((value) => Boolean(value.quoteId) !== (value.totalPaise !== undefined));
export const staffInput = z.object({
  name: label(120), phone: PhoneSchema, role: optional(80), available: z.boolean().default(true),
  archived: z.boolean().default(false),
});
