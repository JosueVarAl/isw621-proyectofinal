const test = require('node:test');
const assert = require('node:assert/strict');
const { handler, _internal } = require('../index');

test('GET /health returns 200 ok', async () => {
  const res = await handler({
    rawPath: '/prod/health',
    requestContext: { http: { method: 'GET' } },
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.status, 'ok');
});

test('POST /reports/generate rejects invalid eventId with 400', async () => {
  const res = await handler({
    rawPath: '/prod/reports/generate',
    requestContext: { http: { method: 'POST' } },
    body: JSON.stringify({ eventId: 'not-valid' }),
  });
  assert.equal(res.statusCode, 400);
});

test('computeSummary and PDF/CSV generators produce valid artifacts', async () => {
  const ev = {
    title: 'AWS Serverless Day',
    location: 'San Jose',
    startDate: new Date().toISOString(),
    status: 'published',
    maxCapacity: 100,
    availableSpots: 75,
  };
  const reservations = [
    {
      _id: 'r1',
      quantity: 2,
      totalAmount: 50,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      attendeeInfo: { name: 'Ana', email: 'ana@example.com' },
    },
  ];
  const summary = _internal.computeSummary(ev, reservations, 1);
  assert.equal(summary.occupiedSpots, 25);
  assert.equal(summary.occupancyRate, 25);
  assert.equal(summary.totalRevenue, 50);

  const csv = _internal.buildCsvReport(ev, reservations, summary);
  assert.ok(csv.includes('AWS Serverless Day'));
  assert.ok(csv.includes('ana@example.com'));

  const pdfBuf = await _internal.buildPdfReport(ev, reservations, summary);
  assert.ok(Buffer.isBuffer(pdfBuf));
  assert.equal(pdfBuf.subarray(0, 4).toString(), '%PDF');
});
