import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Authentication1780000001000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE otp_challenges (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        phone_e164 varchar(20) NOT NULL,
        hashed_code varchar(64) NOT NULL,
        expires_at timestamptz NOT NULL,
        attempts_count integer NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
        resend_available_at timestamptz NOT NULL,
        sent_at timestamptz,
        consumed_at timestamptz,
        ip_address varchar(45) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_otp_phone_created ON otp_challenges (phone_e164, created_at DESC);
      CREATE INDEX idx_otp_ip_created ON otp_challenges (ip_address, created_at DESC);

      CREATE TABLE auth_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        active_tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id);

      CREATE TABLE auth_refresh_tokens (
        token_hash varchar(64) PRIMARY KEY,
        session_id uuid NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
        consumed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_refresh_tokens_session ON auth_refresh_tokens (session_id);

      CREATE TABLE tenant_invitations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        phone_e164 varchar(20) NOT NULL,
        role varchar(30) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF')),
        hashed_token varchar(64) NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        accepted_at timestamptz,
        accepted_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        invited_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_invitations_tenant_phone ON tenant_invitations (tenant_id, phone_e164);

      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
        actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        surface varchar(20) NOT NULL CHECK (surface IN ('MOBILE', 'PORTAL', 'ADMIN', 'SYSTEM')),
        action varchar(100) NOT NULL,
        entity_name varchar(60) NOT NULL,
        entity_id varchar(60) NOT NULL,
        before_state jsonb,
        after_state jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_audit_tenant_created ON audit_logs (tenant_id, created_at DESC);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE audit_logs;
      DROP TABLE tenant_invitations;
      DROP TABLE auth_refresh_tokens;
      DROP TABLE auth_sessions;
      DROP TABLE otp_challenges;
    `);
  }
}
