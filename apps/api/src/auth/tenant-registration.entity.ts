import { EntitySchema } from 'typeorm';

export const registrationRequestEntity = new EntitySchema<{
  userId: string; requestKey: string; payloadHash: string; tenantId: string;
}>({
  name: 'TenantRegistrationRequest', tableName: 'tenant_registration_requests',
  columns: {
    userId: { name: 'user_id', type: 'uuid', primary: true },
    requestKey: { name: 'request_key', type: 'uuid', primary: true },
    payloadHash: { name: 'payload_hash', type: 'varchar', length: 64 },
    tenantId: { name: 'tenant_id', type: 'uuid' },
  },
});
