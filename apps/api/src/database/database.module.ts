import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './database.config';
import { TenantProfilesRepository } from './tenant-profiles.repository';

@Module({
  imports: [TypeOrmModule.forRootAsync({ useFactory: () => ({ ...databaseOptions(), retryAttempts: 1 }) })],
  providers: [TenantProfilesRepository],
  exports: [TenantProfilesRepository],
})
export class DatabaseModule {}
