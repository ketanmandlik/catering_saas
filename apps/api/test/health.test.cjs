require('reflect-metadata');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { configureHttp } = require('../dist/configure-http');
const { HealthModule } = require('../dist/health/health.module');

test('GET /api/v1/health serves the health envelope', async (t) => {
  const app = await NestFactory.create(HealthModule, { logger: false });
  t.after(() => app.close());

  configureHttp(app);
  await app.listen(0, '127.0.0.1');

  const response = await fetch(new URL('/api/v1/health', await app.getUrl()));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.data.status, 'ok');
  assert.equal(body.data.service, 'Caterly API');
  assert.equal(new Date(body.data.timestamp).toISOString(), body.data.timestamp);
});
