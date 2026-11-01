/**
 * Machine-Readable Error Codes Directory
 */
export enum ErrorCode {
  // Authentication & Session
  AUTH_OTP_INVALID = 'AUTH_OTP_INVALID',
  AUTH_OTP_EXPIRED = 'AUTH_OTP_EXPIRED',
  AUTH_OTP_RATE_LIMITED = 'AUTH_OTP_RATE_LIMITED',
  AUTH_UNAUTHORIZED = 'AUTH_UNAUTHORIZED',
  AUTH_FORBIDDEN = 'AUTH_FORBIDDEN',
  AUTH_TOKEN_EXPIRED = 'AUTH_TOKEN_EXPIRED',

  // Tenancy & Entitlements
  TENANT_NOT_FOUND = 'TENANT_NOT_FOUND',
  TENANT_SUSPENDED = 'TENANT_SUSPENDED',
  ENTITLEMENT_EXPIRED = 'ENTITLEMENT_EXPIRED',
  ENTITLEMENT_FORCE_DISABLED = 'ENTITLEMENT_FORCE_DISABLED',
  ENTITLEMENT_LIMIT_EXCEEDED = 'ENTITLEMENT_LIMIT_EXCEEDED',

  // Workflow & Domain
  QUOTATION_LOCKED = 'QUOTATION_LOCKED',
  BOOKING_ALREADY_CONFIRMED = 'BOOKING_ALREADY_CONFIRMED',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',

  // Validation & System
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export interface ApiErrorDetail {
  field?: string;
  code: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: ErrorCode | string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

