import { randomUUID } from 'node:crypto';
import { businessMediaByteLimits } from '@caterly/contracts';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

export function configureHttp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  const expressApp = app as NestExpressApplication;
  // Allow for base64 expansion and the upload's JSON envelope.
  expressApp.useBodyParser('json', {
    limit: Math.ceil(businessMediaByteLimits.LOGO / 3) * 4 + 1024,
    type: (request: Request) => request.method === 'POST'
      && /^\/api\/v1\/business\/media\/?(?:\?|$)/i.test(request.url)
      && Boolean(request.is('application/json')),
  });
  expressApp.useBodyParser('json', { limit: '460kb' });

  const proxyHops = process.env.HTTP_TRUST_PROXY_HOPS;
  if (proxyHops && /^\d{1,2}$/.test(proxyHops)) {
    app.getHttpAdapter().getInstance().set('trust proxy', Number(proxyHops));
  }
  const origins = process.env.CORS_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean) ?? [];
  if (process.env.NODE_ENV === 'production') {
    const portal = process.env.PUBLIC_PORTAL_URL;
    if (!portal || !isHttpsOrigin(portal.replace(/\/$/, '')) || origins.length === 0 || !origins.every(isHttpsOrigin)) {
      throw new Error('Production requires an HTTPS PUBLIC_PORTAL_URL and HTTPS CORS_ORIGINS.');
    }
  }
  if (origins.length > 0) {
    app.enableCors({ origin: origins, credentials: true });
  }
  app.use((request: Request, response: Response, next: NextFunction) => {
    const id = randomUUID();
    const started = performance.now();
    response.setHeader('X-Request-Id', id);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (process.env.NODE_ENV === 'production') {
      response.setHeader('Strict-Transport-Security', 'max-age=31536000');
      response.once('finish', () => {
        console.log(JSON.stringify({
          event: 'http_request', id, method: request.method,
          route: request.route?.path ?? 'unknown', status: response.statusCode,
          durationMs: Math.round(performance.now() - started),
        }));
      });
    }
    next();
  });
}

function isHttpsOrigin(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
}
