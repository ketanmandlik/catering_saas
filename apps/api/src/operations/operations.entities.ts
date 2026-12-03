import { EntitySchema } from 'typeorm';
import type { EntitySchemaOptions } from 'typeorm';
import type { BookingStatus, DietaryType, InquiryStatus, PaymentMethod, PaymentType } from '@caterly/contracts';

export interface Customer { name: string; phone: string; email: string | null; notes: string | null; archived: boolean }
export interface MenuCategory { name: string; archived: boolean }
export interface MenuItem { categoryId: string; name: string; description: string | null; dietaryType: DietaryType; pricePaise: number; isAddOn: boolean; archived: boolean }
export interface MenuPackage { name: string; description: string | null; pricePaise: number; isPublic: boolean; itemIds: string[]; archived: boolean }
export interface Staff { name: string; phone: string; role: string | null; available: boolean; archived: boolean }
export interface Inquiry { customerId: string; packageId: string | null; eventDate: string; timeSlot: string | null; eventType: string; guestCount: number; venue: string | null; notes: string | null; status: InquiryStatus; source: string; consentAt: Date | null; requestKey: string | null }
export interface Booking { inquiryId: string; eventDate: string; timeSlot: string | null; venue: string | null; totalPaise: number; status: BookingStatus }
export interface Payment { bookingId: string; recordedByUserId: string; amountPaise: number; paymentType: PaymentType; method: PaymentMethod; reference: string | null; notes: string | null; requestKey: string }
export interface Checklist { bookingId: string; label: string; completedAt: Date | null; completedBy: string | null }
export interface Assignment { bookingId: string; staffId: string }
export interface QuoteSnapshot {
  tenantName: string; customerName: string; guestCount: number; eventDate: string;
  lines: Array<{ label: string; quantity: number; unitPaise: number; linePaise: number }>;
  subtotalPaise: number; discountPaise: number; taxablePaise: number; taxBps: number; taxPaise: number;
  totalPaise: number; validUntil: string; terms: string | null;
}

export interface Quote { inquiryId: string; version: number; snapshot: QuoteSnapshot; totalPaise: number }

interface Row { id: string; tenantId: string; createdAt: Date; updatedAt: Date }
type Columns<T> = EntitySchemaOptions<T>['columns'];

function tenantTable<T>(name: string, tableName: string, columns: Columns<T>, updated = true) {
  return new EntitySchema<T & Row>({
    name, tableName,
    columns: {
      id: { type: 'uuid', primary: true, generated: 'uuid' },
      tenantId: { name: 'tenant_id', type: 'uuid' },
      createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
      ...(updated ? { updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true } } : {}),
      ...columns,
    } as Columns<T & Row>,
  });
}

function paise(name: string) {
  return { name, type: 'bigint', transformer: { to: (value: number) => value, from: (value: string) => Number(value) } } as const;
}

export const pageEntity = new EntitySchema<{
  tenantId: string; published: boolean; showPrices: boolean; serviceAreas: string; whatsapp: string | null; updatedAt: Date;
}>({
  name: 'PublicPage', tableName: 'public_page_settings',
  columns: {
    tenantId: { name: 'tenant_id', type: 'uuid', primary: true },
    published: { type: 'boolean', default: false },
    showPrices: { name: 'show_prices', type: 'boolean', default: false },
    serviceAreas: { name: 'service_areas', type: 'text', default: '' },
    whatsapp: { type: 'varchar', length: 20, nullable: true },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});

export const customerEntity = tenantTable<Customer>('Customer', 'customers', {
  name: { type: 'varchar', length: 120 }, phone: { type: 'varchar', length: 20 },
  email: { type: 'varchar', length: 255, nullable: true },
  notes: { type: 'text', nullable: true }, archived: { type: 'boolean', default: false },
});

export const categoryEntity = tenantTable<MenuCategory>('MenuCategory', 'menu_categories', {
  name: { type: 'varchar', length: 80 }, archived: { type: 'boolean', default: false },
});

export const checklistTemplateEntity = tenantTable<MenuCategory>('ChecklistTemplate', 'checklist_templates', {
  name: { type: 'varchar', length: 180 }, archived: { type: 'boolean', default: false },
});

export const itemEntity = tenantTable<MenuItem>('MenuItem', 'menu_items', {
  categoryId: { name: 'category_id', type: 'uuid' },
  name: { type: 'varchar', length: 120 }, description: { type: 'text', nullable: true },
  dietaryType: { name: 'dietary_type', type: 'varchar', length: 15 },
  pricePaise: paise('price_paise'), isAddOn: { name: 'is_add_on', type: 'boolean', default: false },
  archived: { type: 'boolean', default: false },
});

export const packageEntity = tenantTable<MenuPackage>('MenuPackage', 'menu_packages', {
  name: { type: 'varchar', length: 120 }, description: { type: 'text', nullable: true },
  pricePaise: paise('price_paise'), isPublic: { name: 'is_public', type: 'boolean', default: false },
  itemIds: { name: 'item_ids', type: 'jsonb', default: () => "'[]'::jsonb" },
  archived: { type: 'boolean', default: false },
});

export const staffEntity = tenantTable<Staff>('StaffProfile', 'staff_profiles', {
  name: { type: 'varchar', length: 120 }, phone: { type: 'varchar', length: 20 },
  role: { type: 'varchar', length: 80, nullable: true }, available: { type: 'boolean', default: true },
  archived: { type: 'boolean', default: false },
});

export const inquiryEntity = tenantTable<Inquiry>('Inquiry', 'inquiries', {
  customerId: { name: 'customer_id', type: 'uuid' }, packageId: { name: 'package_id', type: 'uuid', nullable: true },
  eventDate: { name: 'event_date', type: 'date' }, timeSlot: { name: 'time_slot', type: 'varchar', length: 40, nullable: true },
  eventType: { name: 'event_type', type: 'varchar', length: 80 },
  guestCount: { name: 'guest_count', type: 'integer' }, venue: { type: 'varchar', length: 200, nullable: true },
  notes: { type: 'text', nullable: true }, status: { type: 'varchar', length: 30, default: 'NEW_INQUIRY' },
  source: { type: 'varchar', length: 20 }, consentAt: { name: 'consent_at', type: 'timestamptz', nullable: true },
  requestKey: { name: 'request_key', type: 'uuid', nullable: true },
});

export const bookingEntity = tenantTable<Booking>('Booking', 'bookings', {
  inquiryId: { name: 'inquiry_id', type: 'uuid' }, eventDate: { name: 'event_date', type: 'date' },
  timeSlot: { name: 'time_slot', type: 'varchar', length: 40, nullable: true }, venue: { type: 'varchar', length: 200, nullable: true },
  totalPaise: paise('total_paise'), status: { type: 'varchar', length: 20, default: 'CONFIRMED' },
});

export const quoteEntity = tenantTable<Quote>('QuotationVersion', 'quotation_versions', {
  inquiryId: { name: 'inquiry_id', type: 'uuid' }, version: { type: 'integer' },
  snapshot: { type: 'jsonb' }, totalPaise: paise('total_paise'),
}, false);

export const paymentEntity = tenantTable<Payment>('PaymentEntry', 'payment_entries', {
  bookingId: { name: 'booking_id', type: 'uuid' }, recordedByUserId: { name: 'recorded_by_user_id', type: 'uuid' },
  amountPaise: paise('amount_paise'), paymentType: { name: 'payment_type', type: 'varchar', length: 20 },
  method: { type: 'varchar', length: 20 }, reference: { type: 'varchar', length: 120, nullable: true },
  notes: { type: 'text', nullable: true }, requestKey: { name: 'request_key', type: 'uuid' },
}, false);

export const checklistEntity = tenantTable<Checklist>('ChecklistItem', 'event_checklist_items', {
  bookingId: { name: 'booking_id', type: 'uuid' }, label: { type: 'varchar', length: 180 },
  completedAt: { name: 'completed_at', type: 'timestamptz', nullable: true },
  completedBy: { name: 'completed_by', type: 'uuid', nullable: true },
});

export const assignmentEntity = tenantTable<Assignment>('StaffAssignment', 'staff_assignments', {
  bookingId: { name: 'booking_id', type: 'uuid' }, staffId: { name: 'staff_id', type: 'uuid' },
}, false);

export const publicAttemptEntity = tenantTable<{ ipHash: string }>('PublicInquiryAttempt', 'public_inquiry_attempts', {
  ipHash: { name: 'ip_hash', type: 'varchar', length: 64 },
}, false);

export const operationEntities = [
  pageEntity, customerEntity, categoryEntity, itemEntity, packageEntity, staffEntity,
  inquiryEntity, bookingEntity, quoteEntity, paymentEntity, checklistEntity, checklistTemplateEntity, assignmentEntity, publicAttemptEntity,
];
