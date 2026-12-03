import type { PlanCode, SubscriptionStatus } from '@caterly/contracts';
import { EntitySchema } from 'typeorm';

export type FeatureCode = 'CORE' | 'TEAM_SEATS' | 'MENU_ITEMS' | 'ACTIVE_EVENTS' | 'CHECKLISTS' | 'STAFF_SCHEDULING';

export interface Subscription {
  tenantId: string;
  planCode: PlanCode;
  status: SubscriptionStatus;
  startsAt: Date;
  trialEndsAt: Date | null;
  currentPeriodEndsAt: Date | null;
  graceEndsAt: Date | null;
  updatedAt: Date;
}

export const subscriptionEntity = new EntitySchema<Subscription>({
  name: 'Subscription', tableName: 'subscriptions',
  columns: {
    tenantId: { name: 'tenant_id', type: 'uuid', primary: true },
    planCode: { name: 'plan_code', type: 'varchar', length: 20 },
    status: { type: 'varchar', length: 20 },
    startsAt: { name: 'starts_at', type: 'timestamptz' },
    trialEndsAt: { name: 'trial_ends_at', type: 'timestamptz', nullable: true },
    currentPeriodEndsAt: { name: 'current_period_ends_at', type: 'timestamptz', nullable: true },
    graceEndsAt: { name: 'grace_ends_at', type: 'timestamptz', nullable: true },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});

export const planFeatureEntity = new EntitySchema<{ planCode: PlanCode; feature: FeatureCode; maximum: number | null }>({
  name: 'PlanFeature', tableName: 'plan_features',
  columns: {
    planCode: { name: 'plan_code', type: 'varchar', length: 20, primary: true },
    feature: { type: 'varchar', length: 40, primary: true },
    maximum: { type: 'integer', nullable: true },
  },
});

export const trialHistoryEntity = new EntitySchema<{
  tenantId: string; startedAt: Date; originalEndsAt: Date; flaggedForReview: boolean;
}>({
  name: 'TrialHistory', tableName: 'tenant_trial_history',
  columns: {
    tenantId: { name: 'tenant_id', type: 'uuid', primary: true },
    startedAt: { name: 'started_at', type: 'timestamptz' },
    originalEndsAt: { name: 'original_ends_at', type: 'timestamptz' },
    flaggedForReview: { name: 'flagged_for_review', type: 'boolean', default: false },
  },
});

export interface AccessOverride {
  id: string;
  tenantId: string;
  type: 'FORCE_ENABLE' | 'FORCE_DISABLE';
  planCode: PlanCode | null;
  reason: string;
  actorUserId: string;
  startsAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
}

export const overrideEntity = new EntitySchema<AccessOverride>({
  name: 'SubscriptionOverride', tableName: 'subscription_overrides',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid' },
    type: { type: 'varchar', length: 20 },
    planCode: { name: 'plan_code', type: 'varchar', length: 20, nullable: true },
    reason: { type: 'text' },
    actorUserId: { name: 'actor_user_id', type: 'uuid' },
    startsAt: { name: 'starts_at', type: 'timestamptz' },
    expiresAt: { name: 'expires_at', type: 'timestamptz', nullable: true },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
  },
});

export const subscriptionEventEntity = new EntitySchema<{
  id: string; tenantId: string; actorUserId: string | null; action: string; reason: string;
  beforeState: object | null; afterState: object; createdAt: Date;
}>({
  name: 'SubscriptionEvent', tableName: 'subscription_events',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid' },
    actorUserId: { name: 'actor_user_id', type: 'uuid', nullable: true },
    action: { type: 'varchar', length: 60 },
    reason: { type: 'text' },
    beforeState: { name: 'before_state', type: 'jsonb', nullable: true },
    afterState: { name: 'after_state', type: 'jsonb' },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

export const subscriptionEntities = [subscriptionEntity, planFeatureEntity, trialHistoryEntity, overrideEntity, subscriptionEventEntity];
