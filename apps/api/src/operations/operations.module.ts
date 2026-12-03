import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EntitlementModule } from '../subscriptions/entitlement.module';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';
import { BusinessMediaService } from './media.service';
import { CatalogController, EventsController, PublicBookingController } from './operations.controller';
import { PublicBookingService } from './public-booking.service';

@Module({
  imports: [AuthModule, EntitlementModule],
  controllers: [CatalogController, EventsController, PublicBookingController],
  providers: [CatalogService, EventsService, PublicBookingService, BusinessMediaService],
})
export class OperationsModule {}
