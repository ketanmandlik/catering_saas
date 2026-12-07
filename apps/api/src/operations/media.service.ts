import { businessMediaByteLimits, UserRole, type BusinessMediaKind } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { DataSource, EntitySchema } from 'typeorm';
import { ApiError } from '../api-errors';
import type { Principal } from '../auth/session.service';
import { TenantsService } from '../auth/tenants.service';
import { EntitlementService } from '../subscriptions/entitlement.service';
import { missingResource, operators, tenantLock } from './catalog.service';

interface Media {
  id: string;
  tenantId: string;
  kind: BusinessMediaKind;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  bytes: Buffer;
  createdAt: Date;
}

export const businessMediaEntity = new EntitySchema<Media>({
  name: 'BusinessMedia', tableName: 'business_media',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' }, tenantId: { name: 'tenant_id', type: 'uuid' },
    kind: { type: 'varchar', length: 10 }, mimeType: { name: 'mime_type', type: 'varchar', length: 20 },
    bytes: { type: 'bytea', select: false }, createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

function mediaType(bytes: Buffer): Media['mimeType'] | null {
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) && bytes.subarray(-2).equals(Buffer.from('ffd9', 'hex'))) {
    return 'image/jpeg';
  }
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    && bytes.subarray(12, 16).toString() === 'IHDR' && bytes.subarray(-8, -4).toString() === 'IEND') {
    return 'image/png';
  }
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
    && bytes.readUInt32LE(4) + 8 === bytes.length) {
    return 'image/webp';
  }
  return null;
}

@Injectable()
export class BusinessMediaService {
  constructor(private readonly database: DataSource, private readonly tenants: TenantsService,
    private readonly entitlements: EntitlementService) {}

  async list(principal: Principal, tenantId: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    return this.metadata(tenantId);
  }

  async metadata(tenantId: string) {
    const rows = await this.database.getRepository(businessMediaEntity).find({
      where: { tenantId }, select: ['id', 'kind', 'mimeType', 'createdAt'], order: { createdAt: 'ASC' },
    });
    return rows;
  }

  async save(principal: Principal, tenantId: string, kind: Media['kind'], encoded: string) {
    await this.tenants.requireTenant(principal, tenantId, [UserRole.OWNER, UserRole.ADMIN]);
    const maxBytes = businessMediaByteLimits[kind];
    const tooLarge = () => kind === 'LOGO'
      ? new ApiError(422, 'LOGO_TOO_LARGE', 'Choose a logo up to 4 MB.')
      : new ApiError(422, 'GALLERY_PHOTO_TOO_LARGE', 'Choose a gallery photo up to 320 KB.');
    if (encoded.length > Math.ceil(maxBytes / 3) * 4) throw tooLarge();
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length > maxBytes) throw tooLarge();
    if (bytes.length < 16 || bytes.toString('base64') !== encoded) {
      throw new ApiError(422, 'INVALID_IMAGE', 'Choose a JPEG, PNG, or WebP image.');
    }
    const mimeType = mediaType(bytes);
    if (!mimeType) throw new ApiError(422, 'INVALID_IMAGE', 'Choose a supported image format.');
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CORE', undefined, manager);
      const media = manager.getRepository(businessMediaEntity);
      if (kind === 'LOGO') await media.delete({ tenantId, kind });
      else if (await media.countBy({ tenantId, kind }) >= 8) {
        throw new ApiError(422, 'GALLERY_FULL', 'Remove a photo before adding another.');
      }
      const { id } = await media.save(media.create({ tenantId, kind, mimeType, bytes }));
      return { id, kind, mimeType };
    });
  }

  async remove(principal: Principal, tenantId: string, id: string) {
    await this.tenants.requireTenant(principal, tenantId, [UserRole.OWNER, UserRole.ADMIN]);
    const { affected } = await this.database.getRepository(businessMediaEntity).delete({ tenantId, id });
    if (!affected) throw missingResource();
    return { removed: true };
  }

  async body(tenantId: string, id: string) {
    const row = await this.database.getRepository(businessMediaEntity)
      .findOne({ where: { tenantId, id }, select: ['bytes', 'mimeType'] });
    if (!row) throw missingResource();
    return row;
  }
}
