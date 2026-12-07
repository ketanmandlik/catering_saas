require('reflect-metadata');

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { crc32 } = require('node:zlib');
const { NestFactory } = require('@nestjs/core');
const { DataSource } = require('typeorm');
const { AppModule } = require('../dist/app.module');
const { hashAdminPassword } = require('../dist/admin/admin-auth.service');
const { SmsService } = require('../dist/auth/sms.service');
const { configureHttp } = require('../dist/configure-http');

test('Catering workflow, tenant isolation, OTP, session rotation, and subscription administration', {
  skip: !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL to a dedicated test database',
}, async (t) => {
  Object.assign(process.env, {
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    DATABASE_SSL: 'false',
    NODE_ENV: 'test',
    OTP_PROVIDER: 'development',
    OTP_DEV_CODE: '471258',
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  configureHttp(app);
  app.getHttpAdapter().getInstance().set('trust proxy', 'loopback');
  const database = app.get(DataSource);
  const tenantIds = [];
  const userIds = [];
  const challengeIds = [];
  t.after(async () => {
    try {
      await database.query('DELETE FROM audit_logs WHERE tenant_id = ANY($1::uuid[])', [tenantIds]);
      await database.query('DELETE FROM tenants WHERE id = ANY($1::uuid[])', [tenantIds]);
      await database.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      await database.query('DELETE FROM otp_challenges WHERE id = ANY($1::uuid[])', [challengeIds]);
    } finally {
      await app.close();
    }
  });
  await database.runMigrations();
  const sent = new Map();
  app.get(SmsService).send = async (phone, message) => {
    sent.set(phone, message);
  };
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const testIp = `fd00::${randomUUID().slice(0, 4)}:${randomUUID().slice(0, 4)}`;

  async function call(route, { status = 200, method = 'GET', body, accessToken, key } = {}) {
    const response = await fetch(`${base}/api/v1/${route}`, {
      method,
      headers: {
        'X-Forwarded-For': testIp,
        ...(body && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...(key && { 'Idempotency-Key': key }),
      },
      body: body && JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, status, `${method} ${route} ${JSON.stringify(result)}`);
    return result;
  }

  const phones = Array.from({ length: 3 }, () => `+919${randomUUID().replace(/[^0-9]/g, '').padEnd(9, '1').slice(0, 9)}`);
  async function login(phone, checkOtp = false) {
    const requested = await call('auth/otp/request', { method: 'POST', body: { phone } });
    const { challengeId } = requested.data;
    challengeIds.push(challengeId);
    assert.match(sent.get(phone), /471258/);
    if (checkOtp) {
      const blocked = await call('auth/otp/request', { method: 'POST', status: 429, body: { phone } });
      assert.equal(blocked.error.code, 'AUTH_OTP_RATE_LIMITED');
      const wrong = await call('auth/otp/verify', { method: 'POST', status: 400, body: { challengeId, otp: '123456' } });
      assert.equal(wrong.error.code, 'AUTH_OTP_INVALID');
      const [stored] = await database.query('SELECT attempts_count, hashed_code FROM otp_challenges WHERE id = $1', [challengeId]);
      assert.equal(stored.attempts_count, 1);
      assert.notEqual(stored.hashed_code, '471258');
    }
    const login = await call('auth/otp/verify', { method: 'POST', body: { challengeId, otp: '471258' } });
    userIds.push(login.data.user.id);
    if (checkOtp) {
      await call('auth/otp/verify', { method: 'POST', status: 400, body: { challengeId, otp: '471258' } });
    }
    return login.data;
  }

  async function register(accessToken, phone, name) {
    const key = randomUUID();
    const body = { businessName: name, ownerFullName: 'Test owner', city: 'Pune', contactPhone: phone };
    const tenant = await call('tenants/register', { status: 201, method: 'POST', key, accessToken, body });
    tenantIds.push(tenant.data.tenant.id);
    const replay = await call('tenants/register', { status: 201, method: 'POST', key, accessToken: tenant.data.accessToken, body });
    assert.equal(replay.data.tenant.id, tenant.data.tenant.id);
    return tenant.data;
  }

  const owner = await login(phones[0], true);
  const tenantA = await register(owner.accessToken, phones[0], 'Tenant A');
  const tenantB = await register(tenantA.accessToken, phones[0], 'Tenant B');
  assert.equal(tenantA.subscription.plan, 'PROFESSIONAL');
  assert.equal(tenantA.subscription.status, 'TRIAL');
  const initialAccess = await call(`tenants/${tenantB.tenant.id}/entitlements`, { accessToken: tenantB.accessToken });
  assert.equal(initialAccess.data.planCode, 'PROFESSIONAL');
  assert.ok(initialAccess.data.features.some(({ feature }) => feature === 'CHECKLISTS'));
  await call(`tenants/${tenantA.tenant.id}/team`, { status: 404, accessToken: tenantB.accessToken });
  const switched = await call('auth/tenant', { method: 'POST', accessToken: tenantB.accessToken, body: { tenantId: tenantA.tenant.id } });
  await call('me', { status: 401, accessToken: tenantB.accessToken });
  const team = await call(`tenants/${tenantA.tenant.id}/team`, { accessToken: switched.data.accessToken });
  assert.equal(team.data[0].role, 'OWNER');

  const ownerToken = switched.data.accessToken;
  const slug = tenantA.tenant.slug;
  await call(`public/caterers/${slug}`, { status: 404 });
  await call('health/ready');
  const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
  const logo = await call('business/media', { method: 'POST', status: 201, accessToken: ownerToken, body: { kind: 'LOGO', base64 } });
  await call(`public/caterers/${slug}/media/${logo.data.id}`, { status: 404 });
  await call('business', { accessToken: ownerToken, method: 'PUT', body: {
    name: 'महाराष्ट्र Catering', city: 'Pune', state: 'Maharashtra', contactPhone: phones[0],
    published: true, showPrices: false, description: 'Catering for family celebrations', serviceAreas: 'Pune',
  } });
  const category = await call('menu/categories', { accessToken: ownerToken, method: 'POST', status: 201, body: { name: 'Mains' } });
  const item = await call('menu/items', { accessToken: ownerToken, method: 'POST', status: 201,
    body: { name: 'Vegetable curry', categoryId: category.data.id, dietaryType: 'VEG', pricePaise: 2500, isAddOn: true } });
  const packageBody = { name: 'Wedding buffet', pricePaise: 45000, isPublic: true, itemIds: [item.data.id] };
  const meal = await call('menu/packages', { accessToken: ownerToken, method: 'POST', status: 201, body: packageBody });
  const page = await call(`public/caterers/${slug}`);
  assert.equal(page.data.logoId, logo.data.id);
  const image = await fetch(`${base}/api/v1/public/caterers/${slug}/media/${logo.data.id}`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64'), base64);

  function pngAtSize(bytes) {
    const png = Buffer.from(base64, 'base64');
    const text = Buffer.alloc(bytes - png.length - 12, 0x61);
    text.write('Comment\0');
    const chunk = Buffer.alloc(text.length + 12);
    chunk.writeUInt32BE(text.length);
    chunk.write('tEXt', 4);
    text.copy(chunk, 8);
    chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
    return Buffer.concat([png.subarray(0, -12), chunk, png.subarray(-12)]);
  }

  const maxLogo = pngAtSize(4 * 1024 * 1024);
  const replacement = await call('business/media', {
    method: 'POST', status: 201, accessToken: ownerToken, body: { kind: 'LOGO', base64: maxLogo.toString('base64') },
  });
  const oversizedLogo = await call('business/media', {
    method: 'POST', status: 422, accessToken: ownerToken,
    body: { kind: 'LOGO', base64: pngAtSize(maxLogo.length + 1).toString('base64') },
  });
  assert.equal(oversizedLogo.error.code, 'LOGO_TOO_LARGE');
  const gallerySize = 320 * 1024;
  await call('business/media', {
    method: 'POST', status: 201, accessToken: ownerToken,
    body: { kind: 'GALLERY', base64: pngAtSize(gallerySize).toString('base64') },
  });
  const oversizedGallery = await call('business/media', {
    method: 'POST', status: 422, accessToken: ownerToken,
    body: { kind: 'GALLERY', base64: pngAtSize(gallerySize + 1).toString('base64') },
  });
  assert.equal(oversizedGallery.error.code, 'GALLERY_PHOTO_TOO_LARGE');
  await call('business', { method: 'PUT', status: 413, accessToken: ownerToken, body: { description: 'a'.repeat(461 * 1024) } });
  const updatedPage = await call(`public/caterers/${slug}`);
  assert.equal(updatedPage.data.logoId, replacement.data.id);
  const updatedImage = await fetch(`${base}/api/v1/public/caterers/${slug}/media/${replacement.data.id}`);
  assert.equal(updatedImage.status, 200);
  assert.deepEqual(Buffer.from(await updatedImage.arrayBuffer()), maxLogo);
  await call(`public/caterers/${slug}/media/${logo.data.id}`, { status: 404 });

  assert.equal(page.data.packages[0].id, meal.data.id);
  assert.equal(page.data.packages[0].pricePaise, undefined);
  assert.equal(page.data.tenantId, undefined);
  const qr = await call('business/qr', { accessToken: ownerToken });
  assert.match(qr.data.dataUrl, /^data:image\/png;base64,/);
  assert.match(qr.data.url, /\?source=qr$/);

  const inquiryKey = randomUUID();
  const body = { name: 'सुरेश Patil', phone: phones[2], eventDate: '2030-05-20', guestCount: 250,
    eventType: 'Wedding', timeSlot: 'Evening', venue: 'Pune', consent: true, source: 'QR', packageId: meal.data.id };
  await call(`public/caterers/${slug}/inquiries`, { method: 'POST', status: 201, key: inquiryKey, body });
  await call(`public/caterers/${slug}/inquiries`, { method: 'POST', status: 201, key: inquiryKey, body });
  const inquiries = await call('inquiries', { accessToken: ownerToken });
  assert.equal(inquiries.data.total, 1);
  const inquiry = inquiries.data.items[0];
  assert.equal(inquiry.status, 'NEW_INQUIRY');
  assert.equal(inquiry.source, 'QR');
  assert.ok(inquiry.consentAt);
  assert.equal((await call('bookings', { accessToken: ownerToken })).data.total, 0);
  await call(`inquiries/${inquiry.id}`, { method: 'PUT', accessToken: ownerToken, body: {
    eventDate: body.eventDate, eventType: body.eventType, guestCount: body.guestCount,
    timeSlot: body.timeSlot, venue: 'Pune hall', packageId: meal.data.id,
  } });

  const quotationBody = { packageId: meal.data.id, guestCount: 250, charges: [{ label: 'Transport', amountPaise: 500000 }],
    discountPaise: 100000, taxBps: 500, validUntil: '2030-05-10' };
  const quote = await call(`inquiries/${inquiry.id}/quotations`, { accessToken: ownerToken, method: 'POST', status: 201, body: quotationBody });
  assert.equal(quote.data.totalPaise, 12232500);
  await call(`menu/packages/${meal.data.id}`, { accessToken: ownerToken, method: 'PUT', body: { ...packageBody, pricePaise: 46000 } });
  const revision = await call(`inquiries/${inquiry.id}/quotations`, { accessToken: ownerToken, method: 'POST', status: 201, body: quotationBody });
  assert.equal(revision.data.version, 2);
  const versions = await call(`inquiries/${inquiry.id}/quotations`, { accessToken: ownerToken });
  assert.equal(versions.data[1].totalPaise, quote.data.totalPaise);
  const pdf = await call(`quotations/${quote.data.id}/pdf?format=base64`, { accessToken: ownerToken });
  assert.equal(Buffer.from(pdf.data.dataUrl.split(',')[1], 'base64').toString('utf8', 0, 4), '%PDF');
  await call(`quotations/${quote.data.id}/sent`, { accessToken: ownerToken, method: 'POST', status: 201 });

  const confirmationKey = randomUUID();
  const confirmation = { quoteId: quote.data.id, advance: { amountPaise: 2500000, paymentType: 'ADVANCE', method: 'UPI', reference: 'TEST-UPI' } };
  const booking = await call(`inquiries/${inquiry.id}/convert`, { accessToken: ownerToken, method: 'POST', status: 201,
    key: confirmationKey, body: confirmation });
  const confirmedAgain = await call(`inquiries/${inquiry.id}/convert`, { accessToken: ownerToken, method: 'POST', status: 201,
    key: confirmationKey, body: confirmation });
  assert.equal(confirmedAgain.data.id, booking.data.id);
  assert.equal(confirmedAgain.data.payments.length, 1);
  assert.equal(booking.data.paidPaise, 2500000);
  assert.equal((await call('bookings?day=2030-05-20', { accessToken: ownerToken })).data.total, 1);
  assert.equal((await call('bookings?day=2030-05-21', { accessToken: ownerToken })).data.total, 0);
  const bookingPath = `bookings/${booking.data.id}`;
  const staff = await call('staff', { accessToken: ownerToken, method: 'POST', status: 201,
    body: { name: 'Event lead', phone: phones[1] } });
  await call(`${bookingPath}/staff`, { accessToken: ownerToken, method: 'POST', status: 201, body: { staffId: staff.data.id } });
  const task = await call(`${bookingPath}/checklist`, { accessToken: ownerToken, method: 'POST', status: 201,
    body: { label: 'Confirm equipment' } });
  await call('checklist/templates', { accessToken: ownerToken, method: 'POST', status: 201, body: { name: 'Confirm equipment' } });
  assert.equal((await call('checklist/templates', { accessToken: ownerToken })).data.items[0].name, 'Confirm equipment');
  await call(`${bookingPath}/checklist/${task.data.id}`, { accessToken: ownerToken, method: 'PATCH', body: { done: true } });
  await call(`${bookingPath}/status`, { accessToken: ownerToken, method: 'PATCH', body: { status: 'IN_PROGRESS' } });
  const completed = await call(`${bookingPath}/status`, { accessToken: ownerToken, method: 'PATCH', body: { status: 'COMPLETED' } });
  assert.equal(completed.data.balancePaise, 9732500);
  assert.equal(completed.data.staff.length, 1);
  assert.ok(completed.data.tasks[0].completedAt);
  const settled = await call(`${bookingPath}/payments`, { accessToken: ownerToken, method: 'POST', status: 201, key: randomUUID(),
    body: { amountPaise: completed.data.balancePaise, paymentType: 'FINAL', method: 'CASH' } });
  assert.equal(settled.data.balancePaise, 0);

  const other = await call('auth/tenant', { method: 'POST', accessToken: ownerToken, body: { tenantId: tenantB.tenant.id } });
  assert.equal((await call('inquiries', { accessToken: other.data.accessToken })).data.total, 0);
  await call(bookingPath, { accessToken: other.data.accessToken, status: 404 });
  await call(`customers/${inquiry.customerId}`, { method: 'PUT', accessToken: other.data.accessToken, status: 404,
    body: { name: 'Other tenant', phone: phones[2] } });
  await call('auth/tenant', { method: 'POST', accessToken: other.data.accessToken, body: { tenantId: tenantA.tenant.id } });

  const invitee = await login(phones[1]);
  const stranger = await login(phones[2]);
  const invitation = await call(`tenants/${tenantA.tenant.id}/invitations`, {
    method: 'POST', status: 201, accessToken: switched.data.accessToken, body: { phone: phones[1], role: 'STAFF' },
  });
  assert.equal(invitation.data.role, 'STAFF');
  const token = sent.get(phones[1]).split(' ').at(-1).slice(0, -1);
  await call('tenants/invitations/accept', { method: 'POST', status: 404, accessToken: stranger.accessToken, body: { invitationToken: token } });
  const accepted = await call('tenants/invitations/accept', { method: 'POST', accessToken: invitee.accessToken, body: { invitationToken: token } });
  assert.equal(accepted.data.tenantId, tenantA.tenant.id);
  const history = await database.query(
    'SELECT flagged_for_review FROM tenant_trial_history WHERE tenant_id = ANY($1::uuid[]) ORDER BY flagged_for_review',
    [tenantIds],
  );
  assert.deepEqual(history, [{ flagged_for_review: false }, { flagged_for_review: true }]);
  await call('tenants/invitations/accept', { method: 'POST', status: 404, accessToken: accepted.data.accessToken, body: { invitationToken: token } });
  await call(`tenants/${tenantA.tenant.id}/invitations`, {
    method: 'POST', status: 403, accessToken: accepted.data.accessToken, body: { phone: phones[2], role: 'OWNER' },
  });
  await call('auth/tenant', { method: 'POST', status: 404, accessToken: accepted.data.accessToken, body: { tenantId: tenantB.tenant.id } });
  await call('me/preferences', { method: 'PATCH', accessToken: accepted.data.accessToken, body: { preferredLanguage: 'mr' } });
  const profile = await call('me', { accessToken: accepted.data.accessToken });
  assert.equal(profile.data.user.preferredLanguage, 'mr');

  const adminId = randomUUID();
  userIds.push(adminId);
  const adminEmail = `${adminId}@example.test`;
  const adminPassword = 'test-secret-supplied-by-test-suite';
  await database.query('INSERT INTO users (id, full_name) VALUES ($1, $2)', [adminId, 'Test admin']);
  await database.query('INSERT INTO platform_admins (user_id, email, password_hash) VALUES ($1, $2, $3)',
    [adminId, adminEmail, await hashAdminPassword(adminPassword)]);
  await call('admin/tenants', { status: 401, accessToken: switched.data.accessToken });
  const adminLogin = await call('admin/auth/login', { method: 'POST', body: { email: adminEmail, password: adminPassword } });
  const accessToken = adminLogin.data.accessToken;
  const adminApi = `admin/tenants/${tenantA.tenant.id}`;
  const expiry = new Date(Date.now() + 86400000).toISOString();
  await database.query('UPDATE subscriptions SET trial_ends_at = now() - interval \'1 day\' WHERE tenant_id = $1', [tenantA.tenant.id]);
  const tenantApi = `tenants/${tenantA.tenant.id}`;
  const expired = await call(`${tenantApi}/entitlements`, { accessToken: switched.data.accessToken });
  assert.equal(expired.data.code, 'ENTITLEMENT_EXPIRED');
  await call(`${adminApi}/trial/extend`, { accessToken, method: 'POST', body: { trialEndsAt: expiry, reason: 'Pilot trial extension' } });
  const enabled = await call(`${adminApi}/access-overrides`, {
    accessToken, method: 'POST', status: 201, body: { type: 'FORCE_ENABLE', planCode: 'STARTER', reason: 'Complimentary access' },
  });
  const disabled = await call(`${adminApi}/access-overrides`, {
    accessToken, method: 'POST', status: 201, body: { type: 'FORCE_DISABLE', reason: 'Pilot review' },
  });
  const denied = await call(`${tenantApi}/entitlements`, { accessToken: switched.data.accessToken });
  assert.equal(denied.data.code, 'FORCE_DISABLED');
  await call(`${adminApi}/access-overrides/${disabled.data.id}`, { accessToken, method: 'DELETE', body: { reason: 'Pilot review passed' } });
  const forced = await call(`${tenantApi}/entitlements`, { accessToken: switched.data.accessToken });
  assert.equal(forced.data.planCode, 'STARTER');
  await call(`${adminApi}/business-status`, { accessToken, method: 'PATCH', body: { businessStatus: 'SUSPENDED', reason: 'Pilot suspension test' } });
  const suspended = await call(`${tenantApi}/entitlements`, { accessToken: switched.data.accessToken });
  assert.equal(suspended.data.code, 'TENANT_SUSPENDED');
  await call(`${adminApi}/business-status`, { accessToken, method: 'PATCH', body: { businessStatus: 'ACTIVE', reason: 'Pilot reactivation test' } });
  await call(`${adminApi}/access-overrides/${enabled.data.id}`, { accessToken, method: 'DELETE', body: { reason: 'Restore original plan' } });
  await call(`${adminApi}/subscription`, { accessToken, method: 'PATCH', status: 422,
    body: { planCode: 'STARTER', status: 'ACTIVE', currentPeriodEndsAt: expiry, reason: 'Manual activation' } });
  await call(`${adminApi}/subscription`, { accessToken, method: 'PATCH',
    body: { planCode: 'STARTER', status: 'ACTIVE', currentPeriodEndsAt: expiry, paymentReference: 'TEST-RECEIPT', reason: 'Manual activation' } });
  const audit = await call(`${adminApi}/subscription-audit`, { accessToken });
  const activation = audit.data.items.find((item) => item.action === 'SUBSCRIPTION_UPDATED');
  assert.equal(activation.actorUserId, adminId);
  assert.equal(activation.afterState.collection, 'MANUAL');
  assert.equal(activation.afterState.paymentReference, 'TEST-RECEIPT');
  await call('admin/auth/logout', { accessToken, method: 'POST' });
  await call('admin/tenants', { status: 401, accessToken });

  const rotated = await call('auth/refresh', { method: 'POST', body: { refreshToken: invitee.refreshToken } });
  assert.notEqual(rotated.data.refreshToken, invitee.refreshToken);
  await call('auth/refresh', { method: 'POST', status: 401, body: { refreshToken: invitee.refreshToken } });
  await call('auth/refresh', { method: 'POST', status: 401, body: { refreshToken: rotated.data.refreshToken } });
  await call('me', { status: 401, accessToken: rotated.data.accessToken });
  await call('auth/logout', { method: 'POST', accessToken: switched.data.accessToken, body: { allSessions: true } });
  await call('me', { status: 401, accessToken: switched.data.accessToken });
});
