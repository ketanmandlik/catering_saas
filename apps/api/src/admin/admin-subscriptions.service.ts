import { PlanCode, SubscriptionStatus, TenantBusinessStatus } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, MoreThan } from 'typeorm';
import { ApiError } from '../api-errors';
import { tenantEntity } from '../auth/auth.entities';
import { EntitlementService } from '../subscriptions/entitlement.service';
import { overrideEntity, subscriptionEntity, subscriptionEventEntity } from '../subscriptions/subscription.entities';

export interface ManualSubscription {
  planCode: PlanCode.STARTER | PlanCode.PROFESSIONAL;
  status: SubscriptionStatus.ACTIVE | SubscriptionStatus.PAST_DUE | SubscriptionStatus.EXPIRED | SubscriptionStatus.CANCELLED;
  currentPeriodEndsAt?: string;
  graceEndsAt?: string;
  paymentReference?: string;
  reason: string;
}

export interface OverrideRequest {
  type: 'FORCE_ENABLE' | 'FORCE_DISABLE';
  planCode?: PlanCode.STARTER | PlanCode.PROFESSIONAL;
  expiresAt?: string;
  reason: string;
}

@Injectable()
export class AdminSubscriptionsService {
  constructor(private readonly database: DataSource, private readonly entitlements: EntitlementService) {}

  async tenants(search: string | undefined, page: number, pageSize: number) {
    const query = this.database.getRepository(tenantEntity).createQueryBuilder('tenant');
    if (search) query.where('tenant.name ILIKE :search OR tenant.slug ILIKE :search', { search: `%${search}%` });
    const [items, total] = await query.orderBy('tenant.name', 'ASC').addOrderBy('tenant.id', 'ASC')
      .skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items: items.map(({ id, name, slug, city, state, businessStatus }) => ({
      id, name, slug, city, state, businessStatus,
    })), total, page, pageSize };
  }

  async metrics() {
    const tenants = this.database.getRepository(tenantEntity);
    const subscriptions = this.database.getRepository(subscriptionEntity);
    const now = new Date();
    const [businesses, suspended, trials, paid] = await Promise.all([
      tenants.count(), tenants.countBy({ businessStatus: TenantBusinessStatus.SUSPENDED }),
      subscriptions.countBy({ status: SubscriptionStatus.TRIAL, trialEndsAt: MoreThan(now) }),
      subscriptions.countBy({ status: SubscriptionStatus.ACTIVE, currentPeriodEndsAt: MoreThan(now) }),
    ]);
    return { businesses, suspended, trials, paid };
  }

  async details(tenantId: string) {
    const tenant = await this.database.getRepository(tenantEntity).findOneBy({ id: tenantId });
    if (!tenant) throw this.notFound();
    const effectiveAccess = await this.entitlements.resolve(tenantId);
    const overrides = await this.database.getRepository(overrideEntity).find({
      where: { tenantId, revokedAt: IsNull() }, order: { startsAt: 'DESC' }, take: 50,
    });
    return {
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, city: tenant.city, businessStatus: tenant.businessStatus },
      subscription: effectiveAccess.subscription, effectiveAccess, overrides,
    };
  }

  async audit(tenantId: string, page: number, pageSize: number) {
    if (!await this.database.getRepository(tenantEntity).existsBy({ id: tenantId })) throw this.notFound();
    const [items, total] = await this.database.getRepository(subscriptionEventEntity).findAndCount({
      where: { tenantId }, order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize, take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async update(tenantId: string, adminId: string, changes: ManualSubscription) {
    return this.database.transaction(async (manager) => {
      await this.lockTenant(manager, tenantId);
      const subscriptions = manager.getRepository(subscriptionEntity);
      const previous = await subscriptions.findOneByOrFail({ tenantId });
      const now = new Date();
      const periodEnd = changes.currentPeriodEndsAt ? new Date(changes.currentPeriodEndsAt) : null;
      const graceEnd = changes.graceEndsAt ? new Date(changes.graceEndsAt) : null;
      if (changes.status === SubscriptionStatus.ACTIVE && (!periodEnd || periodEnd <= now || !changes.paymentReference)) {
        throw new ApiError(422, 'VALIDATION_FAILED', 'Active subscriptions need a future end date and a manual payment reference.');
      }
      if (changes.status === SubscriptionStatus.PAST_DUE && (!graceEnd || graceEnd <= now)) {
        throw new ApiError(422, 'VALIDATION_FAILED', 'Past due subscriptions need a future grace-period end date.');
      }
      const subscription = await subscriptions.save({
        ...previous, planCode: changes.planCode, status: changes.status,
        startsAt: changes.status === SubscriptionStatus.ACTIVE ? now : previous.startsAt,
        currentPeriodEndsAt: periodEnd, graceEndsAt: graceEnd,
      });
      await this.record(manager, tenantId, adminId, 'SUBSCRIPTION_UPDATED', changes.reason, previous,
        { ...subscription, paymentReference: changes.paymentReference ?? null, collection: 'MANUAL' });
      return subscription;
    });
  }

  async extendTrial(tenantId: string, adminId: string, trialEndsAt: string, reason: string) {
    return this.database.transaction(async (manager) => {
      await this.lockTenant(manager, tenantId);
      const subscriptions = manager.getRepository(subscriptionEntity);
      const previous = await subscriptions.findOneByOrFail({ tenantId });
      const requested = new Date(trialEndsAt);
      if (previous.status !== SubscriptionStatus.TRIAL || !previous.trialEndsAt) {
        throw new ApiError(409, 'TRIAL_NOT_EXTENDABLE', 'This business is no longer on a trial plan.');
      }
      if (requested <= new Date() || requested <= previous.trialEndsAt) {
        throw new ApiError(422, 'VALIDATION_FAILED', 'The extension must end after the current trial and current time.');
      }
      const subscription = await subscriptions.save({ ...previous, trialEndsAt: requested });
      await this.record(manager, tenantId, adminId, 'TRIAL_EXTENDED', reason, previous, subscription);
      return subscription;
    });
  }

  async grantOverride(tenantId: string, adminId: string, changes: OverrideRequest) {
    return this.database.transaction(async (manager) => {
      await this.lockTenant(manager, tenantId);
      const startsAt = new Date();
      const expiresAt = changes.expiresAt ? new Date(changes.expiresAt) : null;
      if (expiresAt && expiresAt <= startsAt || (changes.type === 'FORCE_ENABLE') !== Boolean(changes.planCode)) {
        throw new ApiError(422, 'VALIDATION_FAILED', 'Set an explicit plan for force-enable and use a future expiry date.');
      }
      const overrides = manager.getRepository(overrideEntity);
      const override = await overrides.save(overrides.create({
        tenantId, actorUserId: adminId, type: changes.type, planCode: changes.planCode ?? null,
        reason: changes.reason, startsAt, expiresAt,
      }));
      await this.record(manager, tenantId, adminId, 'OVERRIDE_GRANTED', changes.reason, null, override);
      return override;
    });
  }

  async revokeOverride(tenantId: string, adminId: string, overrideId: string, reason: string) {
    return this.database.transaction(async (manager) => {
      await this.lockTenant(manager, tenantId);
      const overrides = manager.getRepository(overrideEntity);
      const previous = await overrides.findOneBy({ id: overrideId, tenantId });
      if (!previous) throw this.notFound();
      if (previous.revokedAt) return previous;
      const override = await overrides.save({ ...previous, revokedAt: new Date() });
      await this.record(manager, tenantId, adminId, 'OVERRIDE_REVOKED', reason, previous, override);
      return override;
    });
  }

  async status(tenantId: string, adminId: string, businessStatus: TenantBusinessStatus, reason: string) {
    return this.database.transaction(async (manager) => {
      const tenant = await this.lockTenant(manager, tenantId);
      if (tenant.businessStatus !== businessStatus) {
        await manager.getRepository(tenantEntity).update(tenantId, { businessStatus });
        await this.record(manager, tenantId, adminId, 'BUSINESS_STATUS_CHANGED', reason,
          { businessStatus: tenant.businessStatus }, { businessStatus });
      }
      return { tenantId, businessStatus };
    });
  }

  private async lockTenant(manager: EntityManager, tenantId: string) {
    const tenant = await manager.getRepository(tenantEntity).findOne({ where: { id: tenantId }, lock: { mode: 'pessimistic_write' } });
    if (!tenant) throw this.notFound();
    return tenant;
  }

  private async record(manager: EntityManager, tenantId: string, actorUserId: string,
    action: string, reason: string, beforeState: object | null, afterState: object) {
    await manager.getRepository(subscriptionEventEntity).insert({
      tenantId, actorUserId, action, reason, beforeState, afterState,
    });
  }

  private notFound() {
    return new ApiError(404, 'RESOURCE_NOT_FOUND', 'Business or record not found.');
  }
}
