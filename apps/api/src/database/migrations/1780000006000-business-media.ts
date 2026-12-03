import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BusinessMedia1780000006000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE business_media (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        kind varchar(10) NOT NULL CHECK (kind IN ('LOGO', 'GALLERY')),
        mime_type varchar(20) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
        bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 16 AND 327680),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_business_media_tenant ON business_media (tenant_id, created_at);
      CREATE UNIQUE INDEX uq_business_logo ON business_media (tenant_id) WHERE kind = 'LOGO';
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE business_media');
  }
}
