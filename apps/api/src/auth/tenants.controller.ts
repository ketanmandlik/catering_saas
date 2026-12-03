import { Body, Controller, Get, Headers, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { InviteTeamMemberSchema, TenantRegistrationSchema } from '@caterly/contracts';
import { z } from 'zod';
import { success, validate } from '../api-errors';
import { CurrentPrincipal, SessionGuard } from './session.guard';
import type { Principal } from './session.service';
import { TenantsService } from './tenants.service';

const tenantIdSchema = z.object({ tenantId: z.string().uuid() });

@Controller('tenants')
@UseGuards(SessionGuard)
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Post('register')
  async register(@CurrentPrincipal() principal: Principal, @Headers('idempotency-key') header: string | undefined, @Body() input: unknown) {
    const { requestKey } = validate(z.object({ requestKey: z.string().uuid() }), { requestKey: header });
    const dto = validate(TenantRegistrationSchema, input);
    return success(await this.tenants.register(principal, requestKey, dto));
  }

  @Post('invitations/accept')
  @HttpCode(200)
  async accept(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(z.object({ invitationToken: z.string().regex(/^[\w-]{43}$/) }), input);
    return success(await this.tenants.accept(principal, dto.invitationToken));
  }

  @Post(':tenantId/invitations')
  async invite(@CurrentPrincipal() principal: Principal, @Param() input: unknown, @Body() body: unknown) {
    const { tenantId } = validate(tenantIdSchema, input);
    return success(await this.tenants.invite(principal, tenantId, validate(InviteTeamMemberSchema, body)));
  }

  @Get(':tenantId/team')
  async team(@CurrentPrincipal() principal: Principal, @Param() input: unknown) {
    const { tenantId } = validate(tenantIdSchema, input);
    return success(await this.tenants.team(principal, tenantId));
  }

  @Get(':tenantId/entitlements')
  async access(@CurrentPrincipal() principal: Principal, @Param() input: unknown) {
    const { tenantId } = validate(tenantIdSchema, input);
    return success(await this.tenants.access(principal, tenantId));
  }
}
