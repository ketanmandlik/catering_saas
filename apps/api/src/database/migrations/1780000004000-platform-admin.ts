import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PlatformAdmin1780000004000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE platform_admins (
        user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        email varchar(255) NOT NULL UNIQUE,
        password_hash varchar(161) NOT NULL,
        enabled boolean NOT NULL DEFAULT true
      );

      CREATE TABLE platform_admin_sessions (
        token_hash varchar(64) PRIMARY KEY,
        admin_id uuid NOT NULL REFERENCES platform_admins(user_id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz
      );

      CREATE TABLE platform_admin_login_attempts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email varchar(255) NOT NULL,
        ip_address varchar(45) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_admin_login_email ON platform_admin_login_attempts (email, created_at DESC);
      CREATE INDEX idx_admin_login_ip ON platform_admin_login_attempts (ip_address, created_at DESC);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE platform_admin_login_attempts;
      DROP TABLE platform_admin_sessions;
      DROP TABLE platform_admins;
    `);
  }
}
