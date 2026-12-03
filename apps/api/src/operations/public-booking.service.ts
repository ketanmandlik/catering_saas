import { createHash } from 'node:crypto';
import { TenantBusinessStatus } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, MoreThan } from 'typeorm';
import type { z } from 'zod';
import { ApiError } from '../api-errors';
import { tenantEntity } from '../auth/auth.entities';
import { businessProfileEntity } from '../database/business-profile.entity';
import { EntitlementService } from '../subscriptions/entitlement.service';
import { missingResource, tenantLock } from './catalog.service';
import { EventsService } from './events.service';
import { businessMediaEntity, BusinessMediaService } from './media.service';
import type { publicInquiryInput } from './input';
import { customerEntity, inquiryEntity, packageEntity, pageEntity, publicAttemptEntity } from './operations.entities';

@Injectable()
export class PublicBookingService {
  constructor(private readonly database: DataSource, private readonly events: EventsService,
    private readonly entitlements: EntitlementService, private readonly media: BusinessMediaService) {}

  async directory(search?: string) {
    const query = this.database.getRepository(tenantEntity).createQueryBuilder('tenant')
      .innerJoin(pageEntity.options.name, 'page', 'page.tenant_id = tenant.id AND page.published = true')
      .leftJoin(businessProfileEntity.options.name, 'profile', 'profile.tenant_id = tenant.id')
      .leftJoin(businessMediaEntity.options.name, 'logo', "logo.tenant_id = tenant.id AND logo.kind = 'LOGO'")
      .where('tenant.business_status = :status', { status: TenantBusinessStatus.ACTIVE })
      .select([
        'tenant.slug AS slug',
        'tenant.name AS name',
        'tenant.city AS city',
        'tenant.state AS state',
        'profile.tag_line AS tagline',
        'page.service_areas AS "serviceAreas"',
        'logo.id AS "logoId"',
      ])
      .orderBy('tenant.name', 'ASC')
      .limit(24);
    const term = search?.trim();
    if (term) {
      query.andWhere('(tenant.name ILIKE :term OR tenant.city ILIKE :term OR page.service_areas ILIKE :term)', {
        term: `%${term}%`,
      });
    }
    return query.getRawMany<{
      slug: string;
      name: string;
      city: string;
      state: string;
      tagline: string | null;
      serviceAreas: string;
      logoId: string | null;
    }>();
  }

  async page(slug: string) {
    const { tenant, page } = await this.published(this.database.manager, slug);
    const business = await this.database.getRepository(businessProfileEntity).findOneBy({ tenantId: tenant.id });
    const media = await this.media.metadata(tenant.id);
    const packages = await this.database.getRepository(packageEntity).find({
      where: { tenantId: tenant.id, archived: false, isPublic: true },
      order: { name: 'ASC' }, take: 100,
    });
    return {
      slug, name: tenant.name, city: tenant.city, state: tenant.state, phone: tenant.contactPhone,
      whatsapp: page.whatsapp, serviceAreas: page.serviceAreas,
      tagline: business?.tagLine ?? null, description: business?.description ?? null,
      logoId: media.find((entry) => entry.kind === 'LOGO')?.id ?? null,
      galleryIds: media.filter((entry) => entry.kind === 'GALLERY').map(({ id }) => id),
      packages: packages.map(({ id, name, description, pricePaise }) => ({
        id, name, description, ...(page.showPrices && { pricePaise }),
      })),
    };
  }

  async publicMedia(slug: string, id: string) {
    const { tenant } = await this.published(this.database.manager, slug);
    return this.media.body(tenant.id, id);
  }

  async submit(slug: string, ip: string, input: z.infer<typeof publicInquiryInput>, key: string) {
    if (input.website) throw new ApiError(422, 'VALIDATION_FAILED', 'Unable to submit the form.');
    const { tenant } = await this.published(this.database.manager, slug);
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenant.id);
      await this.published(manager, slug);
      await this.entitlements.require(tenant.id, 'CORE', undefined, manager);
      const existing = await manager.getRepository(inquiryEntity).findOneBy({ tenantId: tenant.id, requestKey: key });
      if (existing) {
        if (!existing.consentAt) throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Submit the form with a new request key.');
        return { received: true };
      }

      const attempts = manager.getRepository(publicAttemptEntity);
      const ipHash = createHash('sha256').update(`inquiry:${tenant.id}:${ip}`).digest('hex');
      if (await attempts.countBy({ tenantId: tenant.id, ipHash, createdAt: MoreThan(new Date(Date.now() - 900000)) }) >= 5) {
        throw new ApiError(429, 'PUBLIC_INQUIRY_RATE_LIMITED', 'Please try again later.');
      }
      if (input.packageId && !await manager.getRepository(packageEntity).existsBy({
        tenantId: tenant.id, id: input.packageId, archived: false, isPublic: true,
      })) throw missingResource();

      const customers = manager.getRepository(customerEntity);
      let customer = await customers.findOneBy({ tenantId: tenant.id, phone: input.phone });
      if (customer?.archived) throw new ApiError(422, 'VALIDATION_FAILED', 'Contact the caterer directly.');
      if (!customer) customer = await customers.save(customers.create({ tenantId: tenant.id, phone: input.phone, name: input.name }));
      await attempts.insert({ tenantId: tenant.id, ipHash });
      await this.events.saveInquiry(manager, tenant.id, {
        customerId: customer.id, packageId: input.packageId, source: input.source, eventDate: input.eventDate,
        eventType: input.eventType, guestCount: input.guestCount, timeSlot: input.timeSlot, venue: input.venue, notes: input.notes,
      }, key, new Date());
      return { received: true };
    });
  }

  private async published(manager: EntityManager, slug: string) {
    const tenant = await manager.getRepository(tenantEntity).findOneBy({ slug, businessStatus: TenantBusinessStatus.ACTIVE });
    if (!tenant) throw missingResource();
    const page = await manager.getRepository(pageEntity).findOneBy({ tenantId: tenant.id, published: true });
    if (!page) throw missingResource();
    return { tenant, page };
  }
}
