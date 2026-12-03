import { Body, Controller, Delete, Get, HttpCode, Ip, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { PlanCode, SubscriptionStatus, TenantBusinessStatus } from '@caterly/contracts';
import { z } from 'zod';
import { success, validate } from '../api-errors';
import { AdminAuthService, type AdminPrincipal } from './admin-auth.service';
import { AdminSubscriptionsService } from './admin-subscriptions.service';
import { CurrentAdmin, PlatformAdminGuard } from './admin.guard';

const reason = z.string().trim().min(4).max(500);
const uuid = z.string().uuid();
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
const mutablePlans = z.union([z.literal(PlanCode.STARTER), z.literal(PlanCode.PROFESSIONAL)]);
const dateTime = z.string().datetime({ offset: true });

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() input: unknown, @Ip() ip: string) {
    const dto = validate(z.object({
      email: z.string().trim().toLowerCase().email().max(255), password: z.string().min(1).max(256),
    }), input);
    return success(await this.auth.login(dto.email, dto.password, ip));
  }

  @Post('logout')
  @UseGuards(PlatformAdminGuard)
  @HttpCode(200)
  async logout(@CurrentAdmin() admin: AdminPrincipal) {
    await this.auth.logout(admin);
    return success({ message: 'Successfully logged out' });
  }
}

@Controller('admin/tenants')
@UseGuards(PlatformAdminGuard)
export class AdminTenantsController {
  constructor(private readonly subscriptions: AdminSubscriptionsService) {}

  @Get('metrics')
  async metrics() {
    return success(await this.subscriptions.metrics());
  }

  @Get()
  async tenants(@Query() input: unknown) {
    const query = validate(pageQuery.extend({ search: z.string().trim().max(120).optional() }), input);
    return success(await this.subscriptions.tenants(query.search, query.page, query.pageSize));
  }

  @Get(':tenantId/subscription')
  async subscription(@Param('tenantId') tenantId: string) {
    return success(await this.subscriptions.details(validate(uuid, tenantId)));
  }

  @Get(':tenantId/subscription-audit')
  async audit(@Param('tenantId') tenantId: string, @Query() input: unknown) {
    const query = validate(pageQuery, input);
    return success(await this.subscriptions.audit(validate(uuid, tenantId), query.page, query.pageSize));
  }

  @Patch(':tenantId/subscription')
  async update(@CurrentAdmin() admin: AdminPrincipal, @Param('tenantId') tenantId: string, @Body() input: unknown) {
    const dto = validate(z.object({
      reason, planCode: mutablePlans, status: z.union([
        z.literal(SubscriptionStatus.ACTIVE), z.literal(SubscriptionStatus.PAST_DUE),
        z.literal(SubscriptionStatus.EXPIRED), z.literal(SubscriptionStatus.CANCELLED),
      ]),
      currentPeriodEndsAt: dateTime.optional(), graceEndsAt: dateTime.optional(),
      paymentReference: z.string().trim().min(1).max(120).optional(),
    }), input);
    return success(await this.subscriptions.update(validate(uuid, tenantId), admin.id, dto));
  }

  @Post(':tenantId/trial/extend')
  @HttpCode(200)
  async extend(@CurrentAdmin() admin: AdminPrincipal, @Param('tenantId') tenantId: string, @Body() input: unknown) {
    const dto = validate(z.object({ trialEndsAt: dateTime, reason }), input);
    return success(await this.subscriptions.extendTrial(validate(uuid, tenantId), admin.id, dto.trialEndsAt, dto.reason));
  }

  @Post(':tenantId/access-overrides')
  async override(@CurrentAdmin() admin: AdminPrincipal, @Param('tenantId') tenantId: string, @Body() input: unknown) {
    const dto = validate(z.object({
      type: z.enum(['FORCE_ENABLE', 'FORCE_DISABLE']), planCode: mutablePlans.optional(),
      expiresAt: dateTime.optional(), reason,
    }), input);
    return success(await this.subscriptions.grantOverride(validate(uuid, tenantId), admin.id, dto));
  }

  @Delete(':tenantId/access-overrides/:overrideId')
  async revoke(@CurrentAdmin() admin: AdminPrincipal, @Param() input: unknown, @Body() body: unknown) {
    const { tenantId, overrideId } = validate(z.object({ tenantId: uuid, overrideId: uuid }), input);
    const dto = validate(z.object({ reason }), body);
    return success(await this.subscriptions.revokeOverride(tenantId, admin.id, overrideId, dto.reason));
  }

  @Patch(':tenantId/business-status')
  async status(@CurrentAdmin() admin: AdminPrincipal, @Param('tenantId') tenantId: string, @Body() input: unknown) {
    const dto = validate(z.object({ businessStatus: z.nativeEnum(TenantBusinessStatus), reason }), input);
    return success(await this.subscriptions.status(validate(uuid, tenantId), admin.id, dto.businessStatus, dto.reason));
  }
}
