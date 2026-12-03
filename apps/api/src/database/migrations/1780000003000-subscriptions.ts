import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Subscriptions1780000003000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE plans (
        code varchar(20) PRIMARY KEY CHECK (code IN ('STARTER', 'PROFESSIONAL')),
        name varchar(100) NOT NULL
      );

      CREATE TABLE plan_features (
        plan_code varchar(20) NOT NULL REFERENCES plans(code) ON DELETE CASCADE,
        feature varchar(40) NOT NULL,
        maximum integer CHECK (maximum > 0),
        PRIMARY KEY (plan_code, feature)
      );

      INSERT INTO plans VALUES ('STARTER', 'Starter'), ('PROFESSIONAL', 'Professional');
      INSERT INTO plan_features VALUES
        ('STARTER', 'CORE', NULL), ('PROFESSIONAL', 'CORE', NULL),
        ('STARTER', 'MENU_ITEMS', 50), ('PROFESSIONAL', 'MENU_ITEMS', NULL),
        ('STARTER', 'ACTIVE_EVENTS', 15), ('PROFESSIONAL', 'ACTIVE_EVENTS', NULL),
        ('STARTER', 'TEAM_SEATS', 1), ('PROFESSIONAL', 'TEAM_SEATS', 5),
        ('PROFESSIONAL', 'CHECKLISTS', NULL), ('PROFESSIONAL', 'STAFF_SCHEDULING', NULL);

      CREATE TABLE subscriptions (
        tenant_id uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
        plan_code varchar(20) NOT NULL REFERENCES plans(code),
        status varchar(20) NOT NULL CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'EXPIRED', 'CANCELLED')),
        starts_at timestamptz NOT NULL,
        trial_ends_at timestamptz,
        current_period_ends_at timestamptz,
        grace_ends_at timestamptz,
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE tenant_trial_history (
        tenant_id uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
        started_at timestamptz NOT NULL,
        original_ends_at timestamptz NOT NULL,
        flagged_for_review boolean NOT NULL DEFAULT false
      );

      CREATE TABLE subscription_overrides (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        type varchar(20) NOT NULL CHECK (type IN ('FORCE_ENABLE', 'FORCE_DISABLE')),
        plan_code varchar(20) REFERENCES plans(code),
        CHECK ((type = 'FORCE_ENABLE') = (plan_code IS NOT NULL)),
        reason text NOT NULL,
        actor_user_id uuid NOT NULL REFERENCES users(id),
        starts_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz,
        revoked_at timestamptz,
        CHECK (expires_at IS NULL OR expires_at > starts_at)
      );
      CREATE INDEX idx_subscription_overrides_tenant ON subscription_overrides (tenant_id, starts_at DESC);

      CREATE TABLE subscription_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        action varchar(60) NOT NULL,
        reason text NOT NULL,
        before_state jsonb,
        after_state jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_subscription_events_tenant ON subscription_events (tenant_id, created_at DESC);

      INSERT INTO tenant_trial_history (tenant_id, started_at, original_ends_at)
        SELECT id, created_at,
          ((((created_at AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '1 month')::date + 1)::timestamp
            AT TIME ZONE 'Asia/Kolkata') - INTERVAL '1 millisecond'
        FROM tenants;

      INSERT INTO subscriptions (tenant_id, plan_code, status, starts_at, trial_ends_at)
        SELECT tenant_id, 'PROFESSIONAL', 'TRIAL', started_at, original_ends_at FROM tenant_trial_history;

      INSERT INTO subscription_events (tenant_id, action, reason, after_state)
        SELECT tenant_id, 'TRIAL_GRANTED', 'Trial provisioned for existing business',
          jsonb_build_object('planCode', 'PROFESSIONAL', 'status', 'TRIAL', 'trialEndsAt', original_ends_at)
        FROM tenant_trial_history;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE subscription_events;
      DROP TABLE subscription_overrides;
      DROP TABLE tenant_trial_history;
      DROP TABLE subscriptions;
      DROP TABLE plan_features;
      DROP TABLE plans;
    `);
  }
}
