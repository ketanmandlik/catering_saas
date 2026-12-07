import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BusinessLogoSize1780000008000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE business_media DROP CONSTRAINT business_media_bytes_check,
        ADD CONSTRAINT business_media_bytes_check
        CHECK (octet_length(bytes) BETWEEN 16 AND CASE WHEN kind = 'LOGO' THEN 4194304 ELSE 327680 END)
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE business_media DROP CONSTRAINT business_media_bytes_check,
        ADD CONSTRAINT business_media_bytes_check CHECK (octet_length(bytes) BETWEEN 16 AND 327680)
    `);
  }
}
