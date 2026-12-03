import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EntitlementModule } from '../subscriptions/entitlement.module';
import { AuthController, MeController } from './auth.controller';
import { AUTH_CONFIG, authConfig } from './auth.config';
import { OtpService } from './otp.service';
import { SessionGuard } from './session.guard';
import { SessionService } from './session.service';
import { SmsService } from './sms.service';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

@Module({
  imports: [JwtModule.register({}), EntitlementModule],
  controllers: [AuthController, MeController, TenantsController],
  providers: [{ provide: AUTH_CONFIG, useFactory: authConfig }, OtpService, SessionService, SessionGuard, SmsService, TenantsService],
  exports: [SessionService, SessionGuard, SmsService, TenantsService],
})
export class AuthModule {}
