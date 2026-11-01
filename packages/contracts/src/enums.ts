/**
 * Supported User Roles within a Catering Business
 */
export enum UserRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  STAFF = 'STAFF',
}

/**
 * Tenant Business Operational Status
 */
export enum TenantBusinessStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

/**
 * SaaS Subscription Plans
 */
export enum PlanCode {
  STARTER = 'STARTER',
  PROFESSIONAL = 'PROFESSIONAL',
  BUSINESS = 'BUSINESS',
}

/**
 * Subscription Lifecycle States
 */
export enum SubscriptionStatus {
  TRIAL = 'TRIAL',
  ACTIVE = 'ACTIVE',
  PAST_DUE = 'PAST_DUE',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

/**
 * Super Admin Override Types
 */
export enum OverrideType {
  NONE = 'NONE',
  FORCE_ENABLE = 'FORCE_ENABLE',
  FORCE_DISABLE = 'FORCE_DISABLE',
}

/**
 * Inquiry Workflow Status
 */
export enum InquiryStatus {
  NEW_INQUIRY = 'NEW_INQUIRY',
  QUOTATION_SENT = 'QUOTATION_SENT',
  NEGOTIATION = 'NEGOTIATION',
  AWAITING_CONFIRMATION = 'AWAITING_CONFIRMATION',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

/**
 * Booking Operational Status
 */
export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

/**
 * Quotation Version Status
 */
export enum QuotationStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  ACCEPTED = 'ACCEPTED',
  REVISED = 'REVISED',
  SUPERSEDED = 'SUPERSEDED',
  REJECTED = 'REJECTED',
}

/**
 * Payment Methods (Manual & Offline)
 */
export enum PaymentMethod {
  CASH = 'CASH',
  UPI = 'UPI',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CHEQUE = 'CHEQUE',
}

/**
 * Payment Types
 */
export enum PaymentType {
  ADVANCE = 'ADVANCE',
  PARTIAL = 'PARTIAL',
  FINAL = 'FINAL',
  REFUND = 'REFUND',
  ADJUSTMENT = 'ADJUSTMENT',
}

/**
 * Dietary Categories
 */
export enum DietaryType {
  VEG = 'VEG',
  NON_VEG = 'NON_VEG',
  JAIN = 'JAIN',
  VEGAN = 'VEGAN',
}

/**
 * Mandatory Multilingual Supported Locales (Section 14)
 */
export const SUPPORTED_LANGUAGES = ['en', 'mr', 'hi'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

