import { PlanCode, SubscriptionStatus, TenantBusinessStatus } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, LessThanOrEqual, MoreThan } from 'typeorm';
import { ApiError } from '../api-errors';
import { tenantEntity } from '../auth/auth.entities';
import {
  FeatureCode, overrideEntity, planFeatureEntity, subscriptionEntity, subscriptionEventEntity, trialHistoryEntity,
} from './subscription.entities';
import { professionalTrialEnd } from './trial-dates';

@Injectable()
export class EntitlementService {
  constructor(private readonly dataSource: DataSource) {}

  async grantTrial(manager: EntityManager, tenantId: string, actorUserId: string, flaggedForReview: boolean) {
    const startsAt = new Date();
    const trialEndsAt = professionalTrialEnd(startsAt);
    const subscriptions = manager.getRepository(subscriptionEntity);
    const details = {
      tenantId, startsAt, trialEndsAt, planCode: PlanCode.PROFESSIONAL, status: SubscriptionStatus.TRIAL,
    };
    await manager.getRepository(trialHistoryEntity).insert({
      tenantId, startedAt: startsAt, originalEndsAt: trialEndsAt, flaggedForReview,
    });
    await subscriptions.insert(details);
    await manager.getRepository(subscriptionEventEntity).insert({
      tenantId, actorUserId, action: 'TRIAL_GRANTED', reason: 'New business registration',
      afterState: { ...details, flaggedForReview },
    });
    return details;
  }

  async resolve(tenantId: string, now = new Date(), manager: EntityManager = this.dataSource.manager) {
    const tenant = await manager.getRepository(tenantEntity).findOneBy({ id: tenantId });
    if (!tenant) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Business not found.');

    const subscription = await manager.getRepository(subscriptionEntity).findOneBy({ tenantId });
    const deny = (code: string) => ({ planCode: null, code, features: [], subscription });
    if (tenant.businessStatus === TenantBusinessStatus.SUSPENDED) return deny('TENANT_SUSPENDED');

    const overrides = await manager.getRepository(overrideEntity).find({
      where: [
        { tenantId, revokedAt: IsNull(), startsAt: LessThanOrEqual(now), expiresAt: IsNull() },
        { tenantId, revokedAt: IsNull(), startsAt: LessThanOrEqual(now), expiresAt: MoreThan(now) },
      ],
      order: { startsAt: 'DESC', id: 'DESC' },
    });
    if (overrides.some(({ type }) => type === 'FORCE_DISABLE')) return deny('FORCE_DISABLED');
    const forced = overrides.find(({ type }) => type === 'FORCE_ENABLE');
    let planCode = forced?.planCode ?? null;
    if (!planCode && subscription && subscription.startsAt <= now) {
      if (subscription.status === SubscriptionStatus.TRIAL && subscription.trialEndsAt && subscription.trialEndsAt >= now
        || subscription.status === SubscriptionStatus.ACTIVE && subscription.currentPeriodEndsAt && subscription.currentPeriodEndsAt > now
        || subscription.status === SubscriptionStatus.PAST_DUE && subscription.graceEndsAt && subscription.graceEndsAt > now) {
        planCode = subscription.planCode;
      }
    }
    if (!planCode) return deny('ENTITLEMENT_EXPIRED');

    const features = await manager.getRepository(planFeatureEntity).find({ where: { planCode }, order: { feature: 'ASC' } });
    return {
      planCode, code: forced ? 'FORCE_ENABLED' : 'ENTITLED', subscription,
      features: features.map(({ feature, maximum }) => ({ feature, maximum })),
    };
  }

  async require(tenantId: string, feature: FeatureCode, usage: number | undefined, manager: EntityManager) {
    const access = await this.resolve(tenantId, new Date(), manager);
    if (!access.planCode) throw new ApiError(403, access.code, 'Check your business plan to continue.');
    const entitlement = access.features.find((entry) => entry.feature === feature);
    if (!entitlement) throw new ApiError(403, 'ENTITLEMENT_REQUIRED', 'This feature requires a different plan.');
    if (usage !== undefined && entitlement.maximum !== null && usage >= entitlement.maximum) {
      throw new ApiError(403, 'ENTITLEMENT_LIMIT_EXCEEDED', 'The plan limit for this action has been reached.');
    }
  }
}
