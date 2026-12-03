import { EntitySchema } from 'typeorm';

export const platformAdminEntity = new EntitySchema<{ userId: string; email: string; passwordHash: string; enabled: boolean }>({
  name: 'PlatformAdmin', tableName: 'platform_admins',
  columns: {
    userId: { name: 'user_id', type: 'uuid', primary: true },
    email: { type: 'varchar', length: 255 },
    passwordHash: { name: 'password_hash', type: 'varchar', length: 161 },
    enabled: { type: 'boolean', default: true },
  },
});

export const adminSessionEntity = new EntitySchema<{
  tokenHash: string; adminId: string; expiresAt: Date; revokedAt: Date | null;
}>({
  name: 'PlatformAdminSession', tableName: 'platform_admin_sessions',
  columns: {
    tokenHash: { name: 'token_hash', type: 'varchar', length: 64, primary: true },
    adminId: { name: 'admin_id', type: 'uuid' },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
  },
});

export const adminLoginAttemptEntity = new EntitySchema<{ id: string; email: string; ipAddress: string; createdAt: Date }>({
  name: 'PlatformAdminLoginAttempt', tableName: 'platform_admin_login_attempts',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    email: { type: 'varchar', length: 255 },
    ipAddress: { name: 'ip_address', type: 'varchar', length: 45 },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

export const adminEntities = [platformAdminEntity, adminSessionEntity, adminLoginAttemptEntity];
