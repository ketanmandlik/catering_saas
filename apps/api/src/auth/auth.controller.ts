import { Body, Controller, Get, HttpCode, Ip, Patch, Post, UseGuards } from '@nestjs/common';
import { OtpRequestSchema, OtpVerifySchema, UserPreferencesSchema } from '@caterly/contracts';
import { DataSource } from 'typeorm';
import { z } from 'zod';
import { success, validate } from '../api-errors';
import { phoneEntity, userEntity } from './auth.entities';
import { OtpService } from './otp.service';
import { CurrentPrincipal, SessionGuard } from './session.guard';
import { type Principal, SessionService } from './session.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly otp: OtpService, private readonly sessions: SessionService) {}

  @Post('otp/request')
  @HttpCode(200)
  async request(@Body() input: unknown, @Ip() ip: string) {
    const dto = validate(OtpRequestSchema, input);
    return success(await this.otp.request(dto.phone, ip));
  }

  @Post('otp/verify')
  @HttpCode(200)
  async verify(@Body() input: unknown) {
    const dto = validate(OtpVerifySchema, input);
    return success(await this.otp.verify(dto.challengeId, dto.otp));
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body() input: unknown) {
    const dto = validate(z.object({ refreshToken: z.string().regex(/^[\w-]{43}$/) }), input);
    return success(await this.sessions.refresh(dto.refreshToken));
  }

  @Post('tenant')
  @UseGuards(SessionGuard)
  @HttpCode(200)
  async selectTenant(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(z.object({ tenantId: z.string().uuid() }), input);
    return success(await this.sessions.selectTenant(principal, dto.tenantId));
  }

  @Post('logout')
  @UseGuards(SessionGuard)
  @HttpCode(200)
  async logout(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(z.object({ allSessions: z.boolean().default(false) }), input ?? {});
    await this.sessions.logout(principal, dto.allSessions);
    return success({ message: 'Successfully logged out' });
  }
}

@Controller('me')
@UseGuards(SessionGuard)
export class MeController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly otp: OtpService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async me(@CurrentPrincipal() principal: Principal) {
    const user = await this.dataSource.getRepository(userEntity).findOneByOrFail({ id: principal.sub });
    const phone = await this.dataSource.getRepository(phoneEntity).findOneByOrFail({ userId: principal.sub, primary: true });
    const current = principal.tenant ? await this.sessions.requireMembership(principal.sub, principal.tenant) : null;
    return success({
      user: { id: user.id, fullName: user.fullName, phone: phone.phone, preferredLanguage: user.preferredLanguage },
      activeTenant: current && { id: current.tenant.id, name: current.tenant.name, role: current.membership.role },
    });
  }

  @Get('tenants')
  async tenants(@CurrentPrincipal() principal: Principal) {
    return success(await this.otp.memberships(this.dataSource.manager, principal.sub));
  }

  @Patch('preferences')
  async preferences(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(UserPreferencesSchema, input);
    await this.dataSource.getRepository(userEntity).update(principal.sub, { preferredLanguage: dto.preferredLanguage });
    return success(dto);
  }
}
