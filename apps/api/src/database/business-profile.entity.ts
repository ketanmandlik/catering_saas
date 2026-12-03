import { EntitySchema } from 'typeorm';

export interface BusinessProfile {
  id: string;
  tenantId: string;
  tagLine: string | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const businessProfileEntity = new EntitySchema<BusinessProfile>({
  name: 'BusinessProfile',
  tableName: 'business_profiles',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    tenantId: { name: 'tenant_id', type: 'uuid', unique: true },
    tagLine: { name: 'tag_line', type: 'varchar', length: 200, nullable: true },
    description: { type: 'text', nullable: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});
