import { z } from 'zod';
import { userEntity } from '../auth/auth.entities';
import dataSource from '../database/data-source';
import { hashAdminPassword } from './admin-auth.service';
import { platformAdminEntity } from './admin.entities';

async function createAdmin() {
  const config = z.object({
    CATERLY_ADMIN_EMAIL: z.string().trim().toLowerCase().email().max(255),
    CATERLY_ADMIN_NAME: z.string().trim().min(2).max(120),
    CATERLY_ADMIN_PASSWORD: z.string().min(16).max(256),
  }).safeParse(process.env);
  if (!config.success) throw new Error('Provide CATERLY_ADMIN_EMAIL, CATERLY_ADMIN_NAME, and CATERLY_ADMIN_PASSWORD (at least 16 characters).');
  const { CATERLY_ADMIN_EMAIL: email, CATERLY_ADMIN_NAME: fullName, CATERLY_ADMIN_PASSWORD: password } = config.data;
  const passwordHash = await hashAdminPassword(password);

  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const admins = manager.getRepository(platformAdminEntity);
      if (await admins.existsBy({ email })) throw new Error('A platform admin with this email already exists.');
      const users = manager.getRepository(userEntity);
      const user = await users.save(users.create({ fullName }));
      await admins.insert({ userId: user.id, email, passwordHash });
    });
    console.log('Platform administrator created.');
  } finally {
    await dataSource.destroy();
  }
}

void createAdmin().catch((error: unknown) => {
  const message = error instanceof Error && !(error as { driverError?: unknown }).driverError ? error.message : 'Database operation failed.';
  console.error(message);
  process.exitCode = 1;
});
