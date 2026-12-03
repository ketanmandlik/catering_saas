import type { MigrationInterface, QueryRunner } from 'typeorm';

export class IdentityAndTenants1780000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name varchar(120) NOT NULL DEFAULT '',
        email varchar(255),
        preferred_language varchar(5) NOT NULL DEFAULT 'en'
          CHECK (preferred_language IN ('en', 'mr', 'hi')),
        avatar_url varchar(500),
        status varchar(20) NOT NULL DEFAULT 'ACTIVE'
          CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE user_phone_numbers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        phone_e164 varchar(20) NOT NULL UNIQUE CHECK (phone_e164 ~ '^\\+[1-9][0-9]{7,14}$'),
        is_primary boolean NOT NULL DEFAULT true,
        verified_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX idx_user_phone_user ON user_phone_numbers (user_id);
      CREATE UNIQUE INDEX uq_primary_phone ON user_phone_numbers (user_id) WHERE is_primary;

      CREATE TABLE tenants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar(150) NOT NULL,
        slug varchar(100) NOT NULL UNIQUE,
        business_status varchar(20) NOT NULL DEFAULT 'ACTIVE'
          CHECK (business_status IN ('ACTIVE', 'SUSPENDED')),
        logo_url varchar(500),
        address text,
        city varchar(100) NOT NULL,
        state varchar(100) NOT NULL DEFAULT 'Maharashtra',
        postal_code varchar(10),
        service_radius_km integer DEFAULT 50,
        contact_phone varchar(20) NOT NULL,
        contact_whatsapp varchar(20),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE tenant_memberships (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role varchar(30) NOT NULL DEFAULT 'STAFF'
          CHECK (role IN ('OWNER', 'ADMIN', 'MANAGER', 'STAFF')),
        status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
        invited_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        joined_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, user_id)
      );

      CREATE INDEX idx_memberships_user ON tenant_memberships (user_id, status);

      CREATE TABLE business_profiles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
        tag_line varchar(200),
        description text,
        fssai_license_number varchar(50),
        gst_number varchar(30),
        bank_name varchar(100),
        bank_account_number varchar(50),
        bank_ifsc varchar(20),
        upi_id varchar(50),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE business_profiles;
      DROP TABLE tenant_memberships;
      DROP TABLE tenants;
      DROP TABLE user_phone_numbers;
      DROP TABLE users;
    `);
  }
}
