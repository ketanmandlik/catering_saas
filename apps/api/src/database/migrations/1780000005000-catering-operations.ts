import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CateringOperations1780000005000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE public_page_settings (
        tenant_id uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
        published boolean NOT NULL DEFAULT false,
        show_prices boolean NOT NULL DEFAULT false,
        service_areas text NOT NULL DEFAULT '',
        whatsapp varchar(20),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO public_page_settings (tenant_id) SELECT id FROM tenants;

      CREATE TABLE customers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name varchar(120) NOT NULL, phone varchar(20) NOT NULL, email varchar(255), notes text,
        archived boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id), UNIQUE (tenant_id, phone)
      );
      CREATE INDEX idx_customer_name ON customers (tenant_id, name);

      CREATE TABLE menu_categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name varchar(80) NOT NULL, archived boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
      );
      CREATE TABLE menu_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        category_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, category_id) REFERENCES menu_categories(tenant_id, id) ON DELETE RESTRICT,
        name varchar(120) NOT NULL, description text,
        dietary_type varchar(15) NOT NULL CHECK (dietary_type IN ('VEG', 'NON_VEG', 'JAIN', 'VEGAN')),
        price_paise bigint NOT NULL CHECK (price_paise >= 0), is_add_on boolean NOT NULL DEFAULT false,
        archived boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id)
      );
      CREATE TABLE menu_packages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name varchar(120) NOT NULL, description text,
        price_paise bigint NOT NULL CHECK (price_paise >= 0), is_public boolean NOT NULL DEFAULT false,
        item_ids jsonb NOT NULL DEFAULT '[]', archived boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id)
      );

      CREATE TABLE inquiries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        customer_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, customer_id) REFERENCES customers(tenant_id, id),
        package_id uuid,
        FOREIGN KEY (tenant_id, package_id) REFERENCES menu_packages(tenant_id, id),
        event_date date NOT NULL, time_slot varchar(40), event_type varchar(80) NOT NULL,
        guest_count integer NOT NULL CHECK (guest_count > 0), venue varchar(200), notes text,
        status varchar(30) NOT NULL DEFAULT 'NEW_INQUIRY'
          CHECK (status IN ('NEW_INQUIRY', 'QUOTATION_SENT', 'NEGOTIATION', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED')),
        source varchar(20) NOT NULL CHECK (source IN ('PHONE', 'WHATSAPP', 'WALK_IN', 'REFERRAL', 'WEB', 'QR')),
        consent_at timestamptz, request_key uuid,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id), UNIQUE (tenant_id, request_key)
      );
      CREATE INDEX idx_inquiries_inbox ON inquiries (tenant_id, created_at DESC);

      CREATE TABLE bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        inquiry_id uuid NOT NULL UNIQUE,
        FOREIGN KEY (tenant_id, inquiry_id) REFERENCES inquiries(tenant_id, id),
        event_date date NOT NULL, time_slot varchar(40), venue varchar(200),
        total_paise bigint NOT NULL CHECK (total_paise >= 0),
        status varchar(20) NOT NULL DEFAULT 'CONFIRMED'
          CHECK (status IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id)
      );
      CREATE INDEX idx_booking_calendar ON bookings (tenant_id, event_date, status);

      CREATE TABLE quotation_versions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        inquiry_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, inquiry_id) REFERENCES inquiries(tenant_id, id),
        version integer NOT NULL CHECK (version > 0), snapshot jsonb NOT NULL,
        total_paise bigint NOT NULL CHECK (total_paise >= 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (inquiry_id, version)
      );

      CREATE TABLE payment_entries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        booking_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, booking_id) REFERENCES bookings(tenant_id, id),
        recorded_by_user_id uuid NOT NULL REFERENCES users(id),
        amount_paise bigint NOT NULL CHECK (amount_paise <> 0),
        payment_type varchar(20) NOT NULL CHECK (payment_type IN ('ADVANCE', 'PARTIAL', 'FINAL', 'REFUND', 'ADJUSTMENT')),
        method varchar(20) NOT NULL CHECK (method IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE')),
        reference varchar(120), notes text, request_key uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, request_key)
      );
      CREATE INDEX idx_payments_booking ON payment_entries (tenant_id, booking_id, created_at);

      CREATE TABLE staff_profiles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name varchar(120) NOT NULL, phone varchar(20) NOT NULL, role varchar(80), available boolean NOT NULL DEFAULT true,
        archived boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, id)
      );

      CREATE TABLE staff_assignments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        booking_id uuid NOT NULL, staff_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, booking_id) REFERENCES bookings(tenant_id, id),
        FOREIGN KEY (tenant_id, staff_id) REFERENCES staff_profiles(tenant_id, id),
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (booking_id, staff_id)
      );

      CREATE TABLE event_checklist_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        booking_id uuid NOT NULL,
        FOREIGN KEY (tenant_id, booking_id) REFERENCES bookings(tenant_id, id),
        label varchar(180) NOT NULL, completed_at timestamptz,
        completed_by uuid REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE public_inquiry_attempts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        ip_hash varchar(64) NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_public_attempts ON public_inquiry_attempts (tenant_id, ip_hash, created_at DESC);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      DROP TABLE public_inquiry_attempts, event_checklist_items, staff_assignments,
        staff_profiles, payment_entries, quotation_versions, bookings, inquiries,
        menu_packages, menu_items, menu_categories, customers, public_page_settings;
    `);
  }
}
