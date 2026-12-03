import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { BusinessProfile, businessProfileEntity } from './business-profile.entity';

type ProfileChanges = Pick<BusinessProfile, 'tagLine' | 'description'>;

export class TenantProfilesRepository {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  findById(tenantId: string, profileId: string): Promise<BusinessProfile | null> {
    return this.manager.getRepository(businessProfileEntity).findOneBy({ tenantId, id: profileId });
  }

  async update(tenantId: string, profileId: string, changes: ProfileChanges): Promise<boolean> {
    const { affected } = await this.manager.getRepository(businessProfileEntity).update(
      { tenantId, id: profileId },
      { tagLine: changes.tagLine, description: changes.description },
    );
    return affected === 1;
  }
}
