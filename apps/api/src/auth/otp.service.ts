import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, LessThan, MoreThan, MoreThanOrEqual, Not } from 'typeorm';
import { ApiError } from '../api-errors';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';
import { otpChallengeEntity, phoneEntity, tenantEntity, membershipEntity, userEntity } from './auth.entities';
import { SessionService } from './session.service';
import { SmsService } from './sms.service';

@Injectable()
export class OtpService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly sms: SmsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async request(phone: string, ipAddress: string) {
    const id = randomUUID();
    const developmentCode = this.config.OTP_PROVIDER === 'development' ? this.config.OTP_DEV_CODE : undefined;
    const code = developmentCode ?? randomInt(0, 1000000).toString().padStart(6, '0');
    const cooldown = this.config.OTP_RESEND_COOLDOWN_SECONDS;
    const lifetime = this.config.OTP_EXPIRY_SECONDS;
    await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, `otp:ip:${ipAddress}`);
      await this.lock(manager, `otp:phone:${phone}`);
      const now = Date.now();
      const challenges = manager.getRepository(otpChallengeEntity);
      const last = await challenges.findOne({ where: { phone }, order: { createdAt: 'DESC' } });
      const window = MoreThanOrEqual(new Date(now - 300000));
      if (last && last.resendAvailableAt.getTime() > now
        || await challenges.countBy({ phone, createdAt: window }) >= 3
        || await challenges.countBy({ ipAddress, createdAt: window }) >= 3) {
        throw new ApiError(429, 'AUTH_OTP_RATE_LIMITED', 'Wait before requesting another code.');
      }
      await challenges.insert({
        id, phone, ipAddress, codeHash: this.hash(id, phone, code),
        expiresAt: new Date(now + lifetime * 1000), resendAvailableAt: new Date(now + cooldown * 1000),
      });
    });
    await this.sms.send(phone, `Your Caterly verification code is ${code}.`);
    await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, `otp:phone:${phone}`);
      const challenges = manager.getRepository(otpChallengeEntity);
      const reserved = await challenges.findOneByOrFail({ id, phone });
      const now = new Date();
      if (await challenges.existsBy({ phone, createdAt: MoreThan(reserved.createdAt), sentAt: Not(IsNull()) })) {
        await challenges.update(id, { sentAt: now, consumedAt: now });
      } else {
        await challenges.update({ phone, createdAt: LessThan(reserved.createdAt), consumedAt: IsNull() }, { consumedAt: now });
        await challenges.update(id, { sentAt: now });
      }
    });

    return { challengeId: id, resendAvailableInSeconds: cooldown, expiresInSeconds: lifetime };
  }

  async verify(id: string, code: string) {
    const result = await this.dataSource.transaction(async (manager) => {
      const challenges = manager.getRepository(otpChallengeEntity);
      const candidate = await challenges.findOneBy({ id });
      if (!candidate) return { error: 'AUTH_OTP_INVALID' } as const;
      await this.lock(manager, `otp:phone:${candidate.phone}`);
      const challenge = await challenges.findOneByOrFail({ id });
      if (!challenge.sentAt) return { error: 'AUTH_OTP_INVALID' } as const;
      if (challenge.attempts >= this.config.OTP_MAX_ATTEMPTS) return { error: 'AUTH_OTP_RATE_LIMITED' } as const;
      if (challenge.consumedAt) return { error: 'AUTH_OTP_INVALID' } as const;
      if (challenge.expiresAt.getTime() <= Date.now()) return { error: 'AUTH_OTP_EXPIRED' } as const;

      const actual = Buffer.from(this.hash(id, challenge.phone, code), 'hex');
      const stored = Buffer.from(challenge.codeHash, 'hex');
      if (!timingSafeEqual(actual, stored)) {
        await challenges.increment({ id }, 'attempts', 1);
        return { error: challenge.attempts + 1 >= this.config.OTP_MAX_ATTEMPTS
          ? 'AUTH_OTP_RATE_LIMITED' : 'AUTH_OTP_INVALID' } as const;
      }
      await challenges.update(id, { consumedAt: new Date() });
      const user = await this.verifiedUser(manager, challenge.phone);
      if (user.status !== 'ACTIVE') return { error: 'UNAUTHENTICATED' } as const;

      const memberships = await this.memberships(manager, user.id);
      const activeTenantId = memberships.length === 1 ? memberships[0].tenantId : null;
      const tokens = await this.sessions.open(manager, user.id, activeTenantId);
      return { value: {
        ...tokens,
        user: { id: user.id, fullName: user.fullName, phone: challenge.phone, preferredLanguage: user.preferredLanguage },
        memberships,
        activeTenantId,
        requiresOnboarding: memberships.length === 0,
      } } as const;
    });
    if (result.value) return result.value;
    const status = result.error === 'AUTH_OTP_RATE_LIMITED' ? 429 : result.error === 'UNAUTHENTICATED' ? 401 : 400;
    throw new ApiError(status, result.error, 'Unable to verify the code.');
  }

  async memberships(manager: EntityManager, userId: string) {
    return manager.getRepository(membershipEntity).createQueryBuilder('membership')
      .innerJoin(tenantEntity.options.name, 'tenant', 'tenant.id = membership.tenantId')
      .select('tenant.id', 'tenantId')
      .addSelect('tenant.name', 'tenantName')
      .addSelect('membership.role', 'role')
      .addSelect('tenant.businessStatus', 'businessStatus')
      .where('membership.userId = :userId AND membership.status = :status', { userId, status: 'ACTIVE' })
      .orderBy('tenant.name', 'ASC')
      .getRawMany<{ tenantId: string; tenantName: string; role: string; businessStatus: string }>();
  }

  private async verifiedUser(manager: EntityManager, phone: string) {
    const users = manager.getRepository(userEntity);
    const phones = manager.getRepository(phoneEntity);
    const verified = await phones.findOneBy({ phone });
    if (verified) return users.findOneByOrFail({ id: verified.userId });

    const user = await users.save(users.create());
    await phones.insert({ userId: user.id, phone });
    return user;
  }

  private hash(id: string, phone: string, code: string) {
    return createHmac('sha256', this.config.OTP_HMAC_SECRET).update(`${id}:${phone}:${code}`).digest('hex');
  }

  private async lock(manager: EntityManager, key: string) {
    await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
  }
}
