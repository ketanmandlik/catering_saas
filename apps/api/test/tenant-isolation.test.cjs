require('reflect-metadata');

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { DataSource } = require('typeorm');
const { databaseOptions } = require('../dist/database/database.config');
const { TenantProfilesRepository } = require('../dist/database/tenant-profiles.repository');

test('PostgreSQL tenant profiles scope both reads and writes', {
  skip: !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL to a dedicated test database',
}, async (t) => {
  const dataSource = await new DataSource(databaseOptions({
    NODE_ENV: 'test',
    DATABASE_URL: process.env.TEST_DATABASE_URL,
  })).initialize();
  t.after(() => dataSource.destroy());
  await dataSource.runMigrations();

  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    const tenantA = randomUUID();
    const tenantB = randomUUID();
    await runner.query(
      `INSERT INTO tenants (id, name, slug, city, contact_phone)
       VALUES ($1::uuid, 'Test A', ($1::uuid)::text, 'Pune', '+919000000001'),
              ($2::uuid, 'Test B', ($2::uuid)::text, 'Pune', '+919000000002')`,
      [tenantA, tenantB],
    );
    const [profileA] = await runner.query(
      `INSERT INTO business_profiles (tenant_id, tag_line) VALUES ($1, 'Tenant A') RETURNING id`,
      [tenantA],
    );
    const [profileB] = await runner.query(
      `INSERT INTO business_profiles (tenant_id, tag_line) VALUES ($1, 'Tenant B') RETURNING id`,
      [tenantB],
    );
    const profiles = new TenantProfilesRepository(runner.manager);
    assert.equal((await profiles.findById(tenantA, profileA.id)).tagLine, 'Tenant A');
    assert.equal((await profiles.findById(tenantB, profileB.id)).tagLine, 'Tenant B');
    assert.equal(await profiles.findById(tenantB, profileA.id), null);
    assert.equal(await profiles.update(tenantB, profileA.id, { tagLine: 'Wrong tenant', description: null }), false);
    assert.equal((await profiles.findById(tenantA, profileA.id)).tagLine, 'Tenant A');
    assert.equal(await profiles.update(tenantA, profileA.id, { tagLine: 'Updated', description: null }), true);
    assert.equal((await profiles.findById(tenantA, profileA.id)).tagLine, 'Updated');
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
  }
});
