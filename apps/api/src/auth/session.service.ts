import { createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { z } from 'zod';
import { ApiError } from '../api-errors';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';
import { AuthSession, membershipEntity, refreshTokenEntity, sessionEntity, tenantEntity, userEntity } from './auth.entities';

const accessClaims = z.object({
  sub: z.string().uuid(),
  sid: z.string().uuid(),
  tenant: z.string().uuid().nullable(),
});

export type Principal = z.infer<typeof accessClaims>;

const unauthenticated = () => new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');

@Injectable()
export class SessionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async open(manager: EntityManager, userId: string, tenantId: string | null) {
    const sessions = manager.getRepository(sessionEntity);
    const expiresAt = new Date(Date.now() + this.config.JWT_REFRESH_EXPIRATION_DAYS * 86400000);
    const session = await sessions.save(sessions.create({ userId, activeTenantId: tenantId, expiresAt }));
    return this.tokens(manager, session);
  }

  async authenticate(authorization: string | undefined): Promise<Principal> {
    const token = authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw unauthenticated();
    const claims = await this.jwt.verifyAsync(token, {
      secret: this.config.JWT_ACCESS_SECRET,
      algorithms: ['HS256'],
      issuer: 'caterly-api',
      audience: 'caterly-mobile',
    }).catch(() => null);
    const parsed = accessClaims.safeParse(claims);
    if (!parsed.success) throw unauthenticated();

    const { sid, sub, tenant } = parsed.data;
    const session = await this.dataSource.getRepository(sessionEntity).findOneBy({
      id: sid, userId: sub, revokedAt: IsNull(),
    });
    if (!session || session.expiresAt.getTime() <= Date.now() || tenant !== session.activeTenantId) {
      throw unauthenticated();
    }
    if (!await this.dataSource.getRepository(userEntity).existsBy({ id: sub, status: 'ACTIVE' })) {
      throw unauthenticated();
    }
    return parsed.data;
  }

  async refresh(refreshToken: string) {
    const tokenHash = this.hash(refreshToken);
    const result = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(refreshTokenEntity);
      const current = await repository.findOneBy({ tokenHash });
      if (!current) return null;

      const sessions = manager.getRepository(sessionEntity);
      const session = await sessions.findOne({
        where: { id: current.sessionId }, lock: { mode: 'pessimistic_write' },
      });
      if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) return null;

      const lockedToken = await repository.findOneByOrFail({ tokenHash });
      if (lockedToken.consumedAt) {
        await sessions.update(session.id, { revokedAt: new Date() });
        return null;
      }
      if (!await manager.getRepository(userEntity).existsBy({ id: session.userId, status: 'ACTIVE' })) return null;

      if (session.activeTenantId && !await manager.getRepository(membershipEntity).existsBy({
        tenantId: session.activeTenantId, userId: session.userId, status: 'ACTIVE',
      })) {
        await sessions.update(session.id, { activeTenantId: null });
        session.activeTenantId = null;
      }
      await repository.update({ tokenHash }, { consumedAt: new Date() });
      return this.tokens(manager, session);
    });
    if (!result) throw unauthenticated();
    return result;
  }

  async selectTenant(principal: Principal, tenantId: string) {
    const session = await this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(sessionEntity);
      const session = await sessions.findOne({
        where: { id: principal.sid, userId: principal.sub, revokedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session || session.expiresAt.getTime() <= Date.now()) throw unauthenticated();
      await this.requireMembership(principal.sub, tenantId, manager);
      await sessions.update(session.id, { activeTenantId: tenantId });
      return { ...session, activeTenantId: tenantId };
    });
    return { accessToken: await this.access(session) };
  }

  async requireMembership(userId: string, tenantId: string, manager: EntityManager = this.dataSource.manager) {
    const membership = await manager.getRepository(membershipEntity).findOneBy({ tenantId, userId, status: 'ACTIVE' });
    const tenant = membership ? await manager.getRepository(tenantEntity).findOneBy({ id: tenantId }) : null;
    if (!tenant || !membership) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Business not found.');
    return { tenant, membership };
  }

  async logout(principal: Principal, all: boolean) {
    const where = all ? { userId: principal.sub, revokedAt: IsNull() }
      : { id: principal.sid, userId: principal.sub, revokedAt: IsNull() };
    await this.dataSource.getRepository(sessionEntity).update(where, { revokedAt: new Date() });
  }

  private async tokens(manager: EntityManager, session: AuthSession) {
    const refreshToken = randomBytes(32).toString('base64url');
    await manager.getRepository(refreshTokenEntity).insert({
      tokenHash: this.hash(refreshToken), sessionId: session.id,
    });
    return { accessToken: await this.access(session), refreshToken };
  }

  private access(session: AuthSession): Promise<string> {
    return this.jwt.signAsync({ sid: session.id, tenant: session.activeTenantId }, {
      secret: this.config.JWT_ACCESS_SECRET,
      algorithm: 'HS256',
      subject: session.userId,
      audience: 'caterly-mobile',
      issuer: 'caterly-api',
      expiresIn: this.config.JWT_ACCESS_EXPIRATION_SECONDS,
    });
  }

  private hash(token: string) {
    return createHmac('sha256', this.config.JWT_REFRESH_SECRET).update(token).digest('hex');
  }
}
