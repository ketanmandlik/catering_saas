import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../api-errors';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';

@Injectable()
export class SmsService {
  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {}

  async send(phone: string, message: string): Promise<void> {
    if (this.config.OTP_PROVIDER === 'development') {
      if (this.config.OTP_DEV_CODE) return;
      throw new ApiError(503, 'SMS_UNAVAILABLE', 'Set OTP_DEV_CODE for local development.');
    }

    const { TWILIO_ACCOUNT_SID: account, TWILIO_AUTH_TOKEN: token, TWILIO_PHONE_NUMBER: from,
      TWILIO_MESSAGING_SERVICE_SID: messagingService } = this.config;
    const body = new URLSearchParams({ To: phone, Body: message });
    if (messagingService) body.set('MessagingServiceSid', messagingService);
    else if (from) body.set('From', from);

    const authorization = Buffer.from(`${account}:${token}`).toString('base64');
    const result = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${account}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${authorization}` },
      body,
      signal: AbortSignal.timeout(8000),
    }).catch(() => undefined);
    if (result?.body) await result.body.cancel();
    if (!result?.ok) {
      throw new ApiError(503, 'SMS_UNAVAILABLE', 'Unable to send the message. Try again later.');
    }
  }
}
