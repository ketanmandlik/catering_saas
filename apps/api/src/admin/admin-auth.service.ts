import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Injectable } from '@nestjs/common';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { ApiError } from '../api-errors';
import { userEntity } from '../auth/auth.entities';
import { adminLoginAttemptEntity, adminSessionEntity, platformAdminEntity } from './admin.entities';

const derive = promisify(scrypt);
const fingerprint = (value: string) => createHash('sha256').update(value).digest('hex');
const missingAdminHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function hashAdminPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}

async function validPassword(password: string, stored: string) {
  const [salt, expected] = stored.split(':');
  const computed = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(computed, Buffer.from(expected, 'hex'));
}

export interface AdminPrincipal {
  id: string;
  tokenHash: string;
}

const unauthorized = () => new ApiError(401, 'ADMIN_UNAUTHENTICATED', 'Sign in as a platform administrator.');

@Injectable()
export class AdminAuthService {
  constructor(private readonly database: DataSource) {}

  async login(email: string, password: string, ipAddress: string) {
    await this.database.transaction(async (manager) => {
      const attempts = manager.getRepository(adminLoginAttemptEntity);
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`admin:ip:${ipAddress}`]);
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`admin:email:${email}`]);
      const createdAt = MoreThan(new Date(Date.now() - 15 * 60 * 1000));
      if (await attempts.countBy({ email, createdAt }) >= 5 || await attempts.countBy({ ipAddress, createdAt }) >= 20) {
        throw new ApiError(429, 'ADMIN_LOGIN_RATE_LIMITED', 'Try again later.');
      }
      await attempts.insert({ email, ipAddress });
    });

    const admin = await this.database.getRepository(platformAdminEntity).findOneBy({ email, enabled: true });
    const verified = await validPassword(password, admin?.passwordHash ?? missingAdminHash);
    if (!admin || !verified
      || !await this.database.getRepository(userEntity).existsBy({ id: admin.userId, status: 'ACTIVE' })) {
      throw unauthorized();
    }

    const accessToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await this.database.getRepository(adminSessionEntity).insert({
      adminId: admin.userId, tokenHash: fingerprint(accessToken), expiresAt,
    });
    return { accessToken, expiresAt, email };
  }

  async authenticate(authorization?: string): Promise<AdminPrincipal> {
    const token = authorization?.match(/^Bearer ([\w-]{43})$/i)?.[1];
    if (!token) throw unauthorized();
    const tokenHash = fingerprint(token);
    const session = await this.database.getRepository(adminSessionEntity).findOneBy({
      tokenHash, revokedAt: IsNull(), expiresAt: MoreThan(new Date()),
    });
    if (!session || !await this.database.getRepository(platformAdminEntity).existsBy({ userId: session.adminId, enabled: true })
      || !await this.database.getRepository(userEntity).existsBy({ id: session.adminId, status: 'ACTIVE' })) {
      throw unauthorized();
    }
    return { id: session.adminId, tokenHash };
  }

  async logout(principal: AdminPrincipal) {
    await this.database.getRepository(adminSessionEntity).update(principal.tokenHash, { revokedAt: new Date() });
  }
}
