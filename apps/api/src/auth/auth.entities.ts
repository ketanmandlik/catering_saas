import { SupportedLanguage, TenantBusinessStatus, UserRole } from '@caterly/contracts';
import { EntitySchema } from 'typeorm';

export const userEntity = new EntitySchema<{
  id: string; fullName: string; preferredLanguage: SupportedLanguage; status: string; updatedAt: Date;
}>({
  name: 'User', tableName: 'users',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    fullName: { name: 'full_name', type: 'varchar', length: 120, default: '' },
    preferredLanguage: { name: 'preferred_language', type: 'varchar', length: 5, default: 'en' },
    status: { type: 'varchar', length: 20, default: 'ACTIVE' },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});

export const phoneEntity = new EntitySchema<{ id: string; userId: string; phone: string; primary: boolean }>({
  name: 'VerifiedPhone', tableName: 'user_phone_numbers',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    userId: { name: 'user_id', type: 'uuid' },
    phone: { name: 'phone_e164', type: 'varchar', length: 20, unique: true },
    primary: { name: 'is_primary', type: 'boolean', default: true },
  },
});

export const tenantEntity = new EntitySchema<{
  id: string; name: string; slug: string; city: string; state: string; contactPhone: string;
  businessStatus: TenantBusinessStatus; updatedAt: Date;
}>({
  name: 'Tenant', tableName: 'tenants',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    name: { type: 'varchar', length: 150 },
    slug: { type: 'varchar', length: 100, unique: true },
    city: { type: 'varchar', length: 100 },
    state: { type: 'varchar', length: 100 },
    contactPhone: { name: 'contact_phone', type: 'varchar', length: 20 },
    businessStatus: { name: 'business_status', type: 'varchar', length: 20, default: 'ACTIVE' },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});

export const membershipEntity = new EntitySchema<{
  id: string; tenantId: string; userId: string; role: UserRole; status: string; invitedByUserId: string | null;
}>({
  name: 'Membership', tableName: 'tenant_memberships',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid' },
    userId: { name: 'user_id', type: 'uuid' },
    role: { type: 'varchar', length: 30 },
    status: { type: 'varchar', length: 20, default: 'ACTIVE' },
    invitedByUserId: { name: 'invited_by_user_id', type: 'uuid', nullable: true },
  },
});

export interface OtpChallenge {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  resendAvailableAt: Date;
  sentAt: Date | null;
  consumedAt: Date | null;
  ipAddress: string;
  createdAt: Date;
}

export const otpChallengeEntity = new EntitySchema<OtpChallenge>({
  name: 'OtpChallenge', tableName: 'otp_challenges',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    phone: { name: 'phone_e164', type: 'varchar', length: 20 },
    codeHash: { name: 'hashed_code', type: 'varchar', length: 64 },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    attempts: { name: 'attempts_count', type: 'integer', default: 0 },
    resendAvailableAt: { name: 'resend_available_at', type: 'timestamptz' },
    sentAt: { name: 'sent_at', type: 'timestamptz', nullable: true },
    consumedAt: { name: 'consumed_at', type: 'timestamptz', nullable: true },
    ipAddress: { name: 'ip_address', type: 'varchar', length: 45 },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

export interface AuthSession {
  id: string;
  userId: string;
  activeTenantId: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

export const sessionEntity = new EntitySchema<AuthSession>({
  name: 'AuthSession', tableName: 'auth_sessions',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    userId: { name: 'user_id', type: 'uuid' },
    activeTenantId: { name: 'active_tenant_id', type: 'uuid', nullable: true },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
  },
});

export const refreshTokenEntity = new EntitySchema<{ tokenHash: string; sessionId: string; consumedAt: Date | null }>({
  name: 'RefreshToken', tableName: 'auth_refresh_tokens',
  columns: {
    tokenHash: { name: 'token_hash', type: 'varchar', length: 64, primary: true },
    sessionId: { name: 'session_id', type: 'uuid' },
    consumedAt: { name: 'consumed_at', type: 'timestamptz', nullable: true },
  },
});

export const invitationEntity = new EntitySchema<{
  id: string; tenantId: string; phone: string; role: UserRole; tokenHash: string;
  expiresAt: Date; revokedAt: Date | null; acceptedAt: Date | null;
  acceptedByUserId: string | null; invitedByUserId: string;
}>({
  name: 'Invitation', tableName: 'tenant_invitations',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid' },
    phone: { name: 'phone_e164', type: 'varchar', length: 20 },
    role: { type: 'varchar', length: 30 },
    tokenHash: { name: 'hashed_token', type: 'varchar', length: 64, unique: true },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
    acceptedAt: { name: 'accepted_at', type: 'timestamptz', nullable: true },
    acceptedByUserId: { name: 'accepted_by_user_id', type: 'uuid', nullable: true },
    invitedByUserId: { name: 'invited_by_user_id', type: 'uuid' },
  },
});

export const auditLogEntity = new EntitySchema<{
  id: string; tenantId: string | null; actorUserId: string | null; surface: string; action: string;
  entityName: string; entityId: string; beforeState: object | null; afterState: object | null;
}>({
  name: 'AuditLog', tableName: 'audit_logs',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid', nullable: true },
    actorUserId: { name: 'actor_user_id', type: 'uuid', nullable: true },
    surface: { type: 'varchar', length: 20 },
    action: { type: 'varchar', length: 100 },
    entityName: { name: 'entity_name', type: 'varchar', length: 60 },
    entityId: { name: 'entity_id', type: 'varchar', length: 60 },
    beforeState: { name: 'before_state', type: 'jsonb', nullable: true },
    afterState: { name: 'after_state', type: 'jsonb', nullable: true },
  },
});

export const authEntities = [
  userEntity, phoneEntity, tenantEntity, membershipEntity, otpChallengeEntity,
  sessionEntity, refreshTokenEntity, invitationEntity, auditLogEntity,
];
