import { createHash, randomBytes } from 'node:crypto';
import { InviteTeamMemberDto, TenantBusinessStatus, TenantRegistrationDto, UserRole } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { ApiError } from '../api-errors';
import { businessProfileEntity } from '../database/business-profile.entity';
import { EntitlementService } from '../subscriptions/entitlement.service';
import { subscriptionEntity } from '../subscriptions/subscription.entities';
import { auditLogEntity, invitationEntity, membershipEntity, phoneEntity, tenantEntity, userEntity } from './auth.entities';
import { Principal, SessionService } from './session.service';
import { SmsService } from './sms.service';
import { registrationRequestEntity } from './tenant-registration.entity';

function digest(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

@Injectable()
export class TenantsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly sms: SmsService,
    private readonly entitlements: EntitlementService,
  ) {}

  async register(principal: Principal, requestKey: string, dto: TenantRegistrationDto) {
    const payloadHash = digest(JSON.stringify(dto));
    const tenant = await this.dataSource.transaction(async (manager) => {
      const requests = manager.getRepository(registrationRequestEntity);
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`registration:${principal.sub}`]);
      const request = await requests.findOneBy({ userId: principal.sub, requestKey });
      const tenants = manager.getRepository(tenantEntity);
      if (request) {
        if (request.payloadHash !== payloadHash) {
          throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Use a new request key when the details change.');
        }
        return tenants.findOneByOrFail({ id: request.tenantId });
      }

      const slugBase = dto.businessName.normalize('NFKD').toLowerCase()
        .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
      const tenant = await tenants.save(tenants.create({
        name: dto.businessName, city: dto.city, state: dto.state, contactPhone: dto.contactPhone,
        slug: `${slugBase || 'caterer'}-${randomBytes(6).toString('hex')}`,
      }));
      await manager.getRepository(userEntity).update(principal.sub, { fullName: dto.ownerFullName });
      const members = manager.getRepository(membershipEntity);
      const flaggedForReview = await members.existsBy({ userId: principal.sub, role: UserRole.OWNER });
      await members.insert({ tenantId: tenant.id, userId: principal.sub, role: UserRole.OWNER });
      await manager.getRepository(businessProfileEntity).insert({ tenantId: tenant.id });
      await this.entitlements.grantTrial(manager, tenant.id, principal.sub, flaggedForReview);
      await requests.insert({ userId: principal.sub, requestKey, payloadHash, tenantId: tenant.id });
      await this.audit(manager, principal.sub, tenant.id, 'TENANT_REGISTERED', 'Tenant', tenant.id, { name: tenant.name });
      return tenant;
    });

    const subscription = await this.dataSource.getRepository(subscriptionEntity).findOneByOrFail({ tenantId: tenant.id });
    return {
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, businessStatus: tenant.businessStatus },
      subscription: { plan: subscription.planCode, status: subscription.status, trialEndsAt: subscription.trialEndsAt },
      ...await this.sessions.selectTenant(principal, tenant.id),
    };
  }

  async invite(principal: Principal, tenantId: string, dto: InviteTeamMemberDto) {
    const { tenant } = await this.requireTenant(principal, tenantId, [UserRole.OWNER, UserRole.ADMIN]);
    if (dto.role === UserRole.OWNER || dto.role === UserRole.ADMIN) {
      await this.requireTenant(principal, tenantId, [UserRole.OWNER]);
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    const invitation = await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`invitations:${tenantId}`]);
      const invitations = manager.getRepository(invitationEntity);
      const members = manager.getRepository(membershipEntity);
      const occupied = await members.countBy({ tenantId, status: 'ACTIVE' });
      await this.entitlements.require(tenantId, 'TEAM_SEATS', occupied, manager);
      const since = new Date(Date.now() - 86400000);
      const recent = invitations.createQueryBuilder('invitation').where('invitation.tenantId = :tenantId', { tenantId })
        .andWhere('invitation.created_at > :since', { since });
      if (await recent.getCount() >= 30
        || await recent.andWhere('invitation.phone = :phone', { phone: dto.phone }).getCount() >= 3) {
        throw new ApiError(429, 'INVITATION_RATE_LIMITED', 'Wait before sending additional invitations.');
      }
      return invitations.save(invitations.create({
        tenantId, expiresAt, phone: dto.phone, role: dto.role, tokenHash: digest(token), invitedByUserId: principal.sub,
      }));
    });
    try {
      await this.sms.send(dto.phone, `You have been invited to Caterly. Your invitation code is ${token}.`);
    } catch (error) {
      await this.dataSource.getRepository(invitationEntity).update(invitation.id, { revokedAt: new Date() });
      throw error;
    }
    await this.audit(this.dataSource.manager, principal.sub, tenant.id, 'MEMBER_INVITED', 'Invitation', invitation.id, { role: dto.role });

    return { invitationId: invitation.id, phone: dto.phone, role: dto.role, expiresAt };
  }

  async accept(principal: Principal, token: string) {
    const result = await this.dataSource.transaction(async (manager) => {
      const invitations = manager.getRepository(invitationEntity);
      const invitation = await invitations.findOne({
        where: { tokenHash: digest(token), revokedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invitation || invitation.acceptedAt || invitation.expiresAt.getTime() <= Date.now()) {
        throw new ApiError(404, 'INVITATION_NOT_FOUND', 'Invitation not found or expired.');
      }
      if (!await manager.getRepository(phoneEntity).existsBy({ userId: principal.sub, phone: invitation.phone })) {
        throw new ApiError(404, 'INVITATION_NOT_FOUND', 'Invitation not found or expired.');
      }

      const tenant = await manager.getRepository(tenantEntity).findOneByOrFail({ id: invitation.tenantId });
      if (tenant.businessStatus !== TenantBusinessStatus.ACTIVE) {
        throw new ApiError(403, 'TENANT_SUSPENDED', 'This business is suspended.');
      }
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`team-seats:${tenant.id}`]);
      const members = manager.getRepository(membershipEntity);
      const existing = await members.findOneBy({ tenantId: tenant.id, userId: principal.sub });
      const role = existing?.status === 'ACTIVE' ? existing.role : invitation.role;
      if (existing?.status !== 'ACTIVE') {
        const occupied = await members.countBy({ tenantId: tenant.id, status: 'ACTIVE' });
        await this.entitlements.require(tenant.id, 'TEAM_SEATS', occupied, manager);
      }
      if (!existing) {
        await members.insert({ tenantId: tenant.id, userId: principal.sub, role, invitedByUserId: invitation.invitedByUserId });
      } else if (existing.status !== 'ACTIVE') {
        await members.update(existing.id, { status: 'ACTIVE', role, invitedByUserId: invitation.invitedByUserId });
      }
      await invitations.update(invitation.id, { acceptedAt: new Date(), acceptedByUserId: principal.sub });
      await this.audit(manager, principal.sub, tenant.id, 'INVITATION_ACCEPTED', 'Invitation', invitation.id, { role });
      return { tenantId: tenant.id, tenantName: tenant.name, role };
    });
    return { ...result, ...await this.sessions.selectTenant(principal, result.tenantId) };
  }

  async team(principal: Principal, tenantId: string) {
    await this.requireTenant(principal, tenantId, [UserRole.OWNER, UserRole.ADMIN]);
    return this.dataSource.getRepository(membershipEntity).createQueryBuilder('membership')
      .innerJoin(userEntity.options.name, 'person', 'person.id = membership.userId')
      .leftJoin(phoneEntity.options.name, 'phone', 'phone.userId = person.id AND phone.primary = true')
      .select('membership.userId', 'userId').addSelect('membership.role', 'role')
      .addSelect('membership.status', 'status').addSelect('person.fullName', 'fullName').addSelect('phone.phone', 'phone')
      .where('membership.tenantId = :tenantId', { tenantId }).orderBy('person.fullName', 'ASC').getRawMany();
  }

  async access(principal: Principal, tenantId: string) {
    if (principal.tenant !== tenantId) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Business not found.');
    await this.sessions.requireMembership(principal.sub, tenantId);
    return this.entitlements.resolve(tenantId);
  }

  async requireTenant(principal: Principal, tenantId: string, roles?: readonly UserRole[], manager?: EntityManager) {
    if (principal.tenant !== tenantId) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Business not found.');
    const context = await this.sessions.requireMembership(principal.sub, tenantId, manager);
    if (context.tenant.businessStatus !== TenantBusinessStatus.ACTIVE) {
      throw new ApiError(403, 'TENANT_SUSPENDED', 'This business is suspended.');
    }
    if (roles && !roles.includes(context.membership.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'This action is unavailable for your role.');
    }
    return context;
  }

  private async audit(manager: EntityManager, userId: string, tenantId: string,
    action: string, entityName: string, entityId: string, afterState: object) {
    await manager.getRepository(auditLogEntity).insert({
      tenantId, actorUserId: userId, surface: 'MOBILE', action, entityName, entityId, afterState,
    });
  }
}
