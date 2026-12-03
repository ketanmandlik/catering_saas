import { Module } from '@nestjs/common';
import { EntitlementModule } from '../subscriptions/entitlement.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminSubscriptionsService } from './admin-subscriptions.service';
import { AdminAuthController, AdminTenantsController } from './admin.controller';
import { PlatformAdminGuard } from './admin.guard';

@Module({
  imports: [EntitlementModule],
  controllers: [AdminAuthController, AdminTenantsController],
  providers: [AdminAuthService, AdminSubscriptionsService, PlatformAdminGuard],
})
export class AdminModule {}
