const test = require('node:test');
const assert = require('node:assert/strict');
const { _internal } = require('../index');

test('buildDailyCsv calculates occupancy percentages cleanly', () => {
  const csv = _internal.buildDailyCsv('2026-12-05', [
    {
      _id: 'ev1',
      title: 'Tech, Music & More',
      status: 'published',
      startDate: '2026-12-10T18:00:00.000Z',
      maxCapacity: 50,
      availableSpots: 10,
    },
  ]);

  assert.ok(csv.includes('2026-12-05'));
  assert.ok(csv.includes('"Tech, Music & More"'));
  assert.ok(csv.includes(',40,80.00'));
});
