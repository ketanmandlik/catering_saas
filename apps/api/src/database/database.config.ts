import { resolve } from 'node:path';
import { config } from 'dotenv';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { z } from 'zod';
import { adminEntities } from '../admin/admin.entities';
import { authEntities } from '../auth/auth.entities';
import { registrationRequestEntity } from '../auth/tenant-registration.entity';
import { operationEntities } from '../operations/operations.entities';
import { businessMediaEntity } from '../operations/media.service';
import { subscriptionEntities } from '../subscriptions/subscription.entities';
import { businessProfileEntity } from './business-profile.entity';
import { IdentityAndTenants1780000000000 } from './migrations/1780000000000-identity-and-tenants';
import { Authentication1780000001000 } from './migrations/1780000001000-authentication';
import { RegistrationRequests1780000002000 } from './migrations/1780000002000-registration-requests';
import { Subscriptions1780000003000 } from './migrations/1780000003000-subscriptions';
import { PlatformAdmin1780000004000 } from './migrations/1780000004000-platform-admin';
import { CateringOperations1780000005000 } from './migrations/1780000005000-catering-operations';
import { BusinessMedia1780000006000 } from './migrations/1780000006000-business-media';
import { ChecklistTemplates1780000007000 } from './migrations/1780000007000-checklist-templates';
import { BusinessLogoSize1780000008000 } from './migrations/1780000008000-business-logo-size';

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url().regex(/^postgres(?:ql)?:\/\//).optional(),
  DATABASE_HOST: z.string().min(1).default('localhost'),
  DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DATABASE_USER: z.string().min(1).default('postgres'),
  DATABASE_PASSWORD: z.string().optional(),
  DATABASE_NAME: z.string().min(1).default('caterly_dev'),
  DATABASE_SSL: z.enum(['true', 'false']).optional(),
}).refine(
  (env) => env.NODE_ENV !== 'production' || Boolean(env.DATABASE_URL || env.DATABASE_PASSWORD),
  { message: 'Production requires DATABASE_URL or DATABASE_PASSWORD' },
);

export function loadProjectEnvironment(): void {
  config({ path: resolve(__dirname, '../../../../.env') });
}

export function databaseOptions(environment: NodeJS.ProcessEnv = process.env): PostgresConnectionOptions {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const keys = result.error.issues.map((issue) => issue.path.join('.') || 'database credentials');
    throw new Error(`Invalid database configuration: ${keys.join(', ')}`);
  }

  const env = result.data;
  const connection = env.DATABASE_URL ? { url: env.DATABASE_URL } : {
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD ?? 'postgres',
    database: env.DATABASE_NAME,
  };

  return {
    type: 'postgres',
    ...connection,
    ssl: (env.DATABASE_SSL ?? (env.NODE_ENV === 'production' ? 'true' : 'false')) === 'true',
    synchronize: false,
    migrationsRun: false,
    installExtensions: false,
    uuidExtension: 'pgcrypto',
    entities: [businessProfileEntity, registrationRequestEntity, ...authEntities, ...subscriptionEntities,
      ...adminEntities, ...operationEntities, businessMediaEntity],
    migrations: [
      IdentityAndTenants1780000000000, Authentication1780000001000, RegistrationRequests1780000002000,
      Subscriptions1780000003000, PlatformAdmin1780000004000, CateringOperations1780000005000,
      BusinessMedia1780000006000, ChecklistTemplates1780000007000, BusinessLogoSize1780000008000,
    ],
  };
}
