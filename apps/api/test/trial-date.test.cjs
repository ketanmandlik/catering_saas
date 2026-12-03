const assert = require('node:assert/strict');
const { test } = require('node:test');
const { professionalTrialEnd } = require('../dist/subscriptions/trial-dates');

test('Professional trial closes at the end of the matching calendar day in IST', () => {
  const cases = [
    ['2026-01-31T12:00:00Z', '2026-02-28T18:29:59.999Z'],
    ['2028-01-31T12:00:00Z', '2028-02-29T18:29:59.999Z'],
    ['2026-08-31T12:00:00Z', '2026-09-30T18:29:59.999Z'],
    ['2026-11-30T20:00:00Z', '2027-01-01T18:29:59.999Z'],
  ];
  for (const [start, end] of cases) {
    assert.equal(professionalTrialEnd(new Date(start)).toISOString(), end);
  }
});
