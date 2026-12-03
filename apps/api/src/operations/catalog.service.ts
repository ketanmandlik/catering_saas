import { UserRole } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, EntitySchema, ILike, In, QueryFailedError, type DeepPartial, type FindOptionsWhere } from 'typeorm';
import type { z } from 'zod';
import { ApiError } from '../api-errors';
import { tenantEntity } from '../auth/auth.entities';
import type { Principal } from '../auth/session.service';
import { TenantsService } from '../auth/tenants.service';
import { businessProfileEntity } from '../database/business-profile.entity';
import { EntitlementService } from '../subscriptions/entitlement.service';
import type { FeatureCode } from '../subscriptions/subscription.entities';
import type { businessInput, itemInput, packageInput } from './input';
import { categoryEntity, itemEntity, packageEntity, pageEntity } from './operations.entities';

export const operators = [UserRole.OWNER, UserRole.ADMIN, UserRole.MANAGER] as const;

export function missingResource() {
  return new ApiError(404, 'RESOURCE_NOT_FOUND', 'Record not found.');
}

export async function tenantLock(manager: EntityManager, tenantId: string) {
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`operations:${tenantId}`]);
}

interface Archivable { id: string; tenantId: string; name: string; archived: boolean }

@Injectable()
export class CatalogService {
  constructor(
    private readonly database: DataSource,
    private readonly tenants: TenantsService,
    private readonly entitlements: EntitlementService,
  ) {}

  async profile(principal: Principal, tenantId: string) {
    const { tenant } = await this.tenants.requireTenant(principal, tenantId, operators);
    const business = await this.database.getRepository(businessProfileEntity).findOneBy({ tenantId });
    const page = await this.database.getRepository(pageEntity).findOneBy({ tenantId });
    return this.profileResult(tenant, business, page);
  }

  async updateProfile(principal: Principal, tenantId: string, input: z.infer<typeof businessInput>) {
    await this.tenants.requireTenant(principal, tenantId, [UserRole.OWNER, UserRole.ADMIN]);
    await this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CORE', undefined, manager);
      await manager.getRepository(tenantEntity).update(tenantId, {
        name: input.name, city: input.city, state: input.state, contactPhone: input.contactPhone,
      });
      const profiles = manager.getRepository(businessProfileEntity);
      const profile = await profiles.findOneBy({ tenantId });
      await profiles.save(profiles.create({
        ...profile, tenantId, tagLine: input.tagLine, description: input.description,
      }));
      await manager.getRepository(pageEntity).save({
        tenantId, published: input.published, showPrices: input.showPrices, serviceAreas: input.serviceAreas,
        whatsapp: input.whatsapp,
      });
    });
    return this.profile(principal, tenantId);
  }

  async list<T extends Archivable>(principal: Principal, tenantId: string, entity: EntitySchema<T>,
    filter: { search?: string; page: number; pageSize: number }, feature?: FeatureCode) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    if (feature) {
      const access = await this.entitlements.resolve(tenantId);
      if (access.planCode && !access.features.some((entry) => entry.feature === feature)) {
        throw new ApiError(403, 'ENTITLEMENT_REQUIRED', 'This feature requires a different plan.');
      }
    }
    const where = {
      tenantId, archived: false, ...(filter.search ? { name: ILike(`%${filter.search}%`) } : {}),
    } as FindOptionsWhere<T>;
    const [items, total] = await this.database.getRepository(entity).findAndCount({
      where, order: { name: 'ASC', id: 'ASC' } as never,
      skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize,
    });
    return { items, total, page: filter.page, pageSize: filter.pageSize };
  }

  async save<T extends Archivable>(principal: Principal, tenantId: string, entity: EntitySchema<T>,
    input: DeepPartial<Omit<T, 'id' | 'tenantId'>> & { archived?: boolean }, id?: string, feature: FeatureCode = 'CORE') {
    await this.tenants.requireTenant(principal, tenantId, operators);
    try {
      return await this.database.transaction(async (manager) => {
        await tenantLock(manager, tenantId);
        const records = manager.getRepository(entity);
        const current = id ? await records.findOneBy({ id, tenantId } as FindOptionsWhere<T>) : null;
        if (id && !current) throw missingResource();
        let count: number | undefined;
        if (feature === 'MENU_ITEMS' && (!current || current.archived) && !input.archived) {
          count = await records.countBy({ tenantId, archived: false } as FindOptionsWhere<T>);
        }
        await this.entitlements.require(tenantId, feature, count, manager);
        if (entity.options.tableName === itemEntity.options.tableName) {
          const dto = input as z.infer<typeof itemInput>;
          if (!await manager.getRepository(categoryEntity).existsBy({ tenantId, id: dto.categoryId, archived: false })) {
            throw missingResource();
          }
        }
        if (entity.options.tableName === packageEntity.options.tableName) {
          const ids = (input as z.infer<typeof packageInput>).itemIds;
          if (ids.length && await manager.getRepository(itemEntity).countBy({ tenantId, id: In(ids), archived: false }) !== ids.length) {
            throw missingResource();
          }
        }
        return records.save(records.create({ ...current, ...input, ...(id && { id }), tenantId } as DeepPartial<T>));
      });
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === '23505') {
        throw new ApiError(409, 'RECORD_ALREADY_EXISTS', 'A record with these details already exists.');
      }
      throw error;
    }
  }

  private profileResult(
    tenant: { id: string; name: string; slug: string; city: string; state: string; contactPhone: string },
    profile: { tagLine: string | null; description: string | null } | null,
    page: { published: boolean; showPrices: boolean; whatsapp: string | null; serviceAreas: string } | null,
  ) {
    const origin = process.env.PUBLIC_PORTAL_URL?.replace(/\/$/, '') || 'http://localhost:3000';
    return {
      id: tenant.id, name: tenant.name, slug: tenant.slug, city: tenant.city, state: tenant.state,
      contactPhone: tenant.contactPhone, tagLine: profile?.tagLine ?? null, description: profile?.description ?? null,
      published: page?.published ?? false, showPrices: page?.showPrices ?? false,
      whatsapp: page?.whatsapp ?? null, serviceAreas: page?.serviceAreas ?? '',
      publicUrl: `${origin}/c/${tenant.slug}`,
    };
  }
}
