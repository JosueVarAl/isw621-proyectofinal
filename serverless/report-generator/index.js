const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { MongoClient, ObjectId } = require('mongodb');
const PDFDocument = require('pdfkit');

const region = process.env.AWS_REGION || 'us-east-1';
const s3 = new S3Client({ region });
const ssm = new SSMClient({ region });

let cachedMongoClient = null;
let cachedMongoUri = null;

// Lee la conexión a MongoDB desde SSM Parameter Store (guardada cifrada en AWS)
// y la deja en memoria para no pedirla en cada llamada.
async function getMongoUri() {
  if (cachedMongoUri) return cachedMongoUri;
  if (process.env.MONGODB_URI) {
    cachedMongoUri = process.env.MONGODB_URI;
    return cachedMongoUri;
  }
  const prefix = process.env.SSM_PREFIX || '/eventhub/prod';
  const res = await ssm.send(
    new GetParameterCommand({
      Name: `${prefix}/MONGODB_URI`,
      WithDecryption: true,
    })
  );
  cachedMongoUri = res.Parameter.Value;
  return cachedMongoUri;
}

// Abre la conexión a MongoDB una sola vez y la reutiliza mientras la Lambda siga activa.
async function getDb() {
  if (!cachedMongoClient) {
    const uri = await getMongoUri();
    cachedMongoClient = new MongoClient(uri, { maxPoolSize: 5 });
    await cachedMongoClient.connect();
  }
  return cachedMongoClient.db();
}

// Pone comillas a los valores para que una coma dentro del texto no rompa el CSV.
function escapeCsv(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Arma el reporte en formato CSV (se abre en Excel).
function buildCsvReport(eventDoc, reservations, summary) {
  const header = [
    `# EventHub Report: ${eventDoc.title}`,
    `# Date: ${new Date(eventDoc.startDate).toISOString()} | Location: ${eventDoc.location}`,
    `# Capacity: ${summary.maxCapacity} | Occupied: ${summary.occupiedSpots} (${summary.occupancyRate}%) | Revenue: $${summary.totalRevenue}`,
    'reservationId,attendeeName,attendeeEmail,quantity,totalAmount,status,createdAt',
  ];

  const rows = reservations.map((r) =>
    [
      r._id,
      r.attendeeInfo?.name || 'N/A',
      r.attendeeInfo?.email || 'N/A',
      r.quantity,
      r.totalAmount,
      r.status,
      new Date(r.createdAt).toISOString(),
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [...header, ...rows].join('\n');
}

// Arma el reporte en PDF con pdfkit.
function buildPdfReport(eventDoc, reservations, summary) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).text('EventHub — Event Analytics Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(12).text(`Generated: ${new Date().toISOString()}`, { align: 'center' });
    doc.moveDown();

    doc.fontSize(14).text(`Event: ${eventDoc.title}`);
    doc.fontSize(11).text(`Location: ${eventDoc.location}`);
    doc.text(`Start Date: ${new Date(eventDoc.startDate).toLocaleString()}`);
    doc.text(`Status: ${eventDoc.status}`);
    doc.moveDown();

    doc.fontSize(13).text('Occupancy & Revenue Summary', { underline: true });
    doc.fontSize(11);
    doc.text(`Max Capacity: ${summary.maxCapacity}`);
    doc.text(`Available Spots: ${summary.availableSpots}`);
    doc.text(`Occupied Spots: ${summary.occupiedSpots} (${summary.occupancyRate}%)`);
    doc.text(`Confirmed Reservations: ${summary.confirmedCount}`);
    doc.text(`Cancelled Reservations: ${summary.cancelledCount}`);
    doc.text(`Checked-In Tickets: ${summary.checkedInTickets}`);
    doc.text(`Total Revenue: $${summary.totalRevenue}`);
    doc.moveDown();

    doc.fontSize(13).text(`Reservations (${reservations.length})`, { underline: true });
    doc.fontSize(10);
    if (reservations.length === 0) {
      doc.text('No reservations recorded yet.');
    } else {
      for (const r of reservations.slice(0, 100)) {
        const name = r.attendeeInfo?.name || 'Attendee';
        const email = r.attendeeInfo?.email || '';
        doc.text(`• ${name} (${email}) — Qty: ${r.quantity} | $${r.totalAmount} | ${r.status}`);
      }
    }

    doc.end();
  });
}

// Calcula los números del reporte: reservas, espacios vendidos, ingresos, ocupación y asistencia.
function computeSummary(eventDoc, reservations, checkedInTickets) {
  const occupiedSpots = Math.max(0, (eventDoc.maxCapacity || 0) - (eventDoc.availableSpots || 0));
  const occupancyRate =
    eventDoc.maxCapacity > 0
      ? Number(((occupiedSpots / eventDoc.maxCapacity) * 100).toFixed(2))
      : 0;
  const confirmed = reservations.filter((r) => r.status === 'confirmed');
  const cancelled = reservations.filter((r) => r.status === 'cancelled');
  const totalRevenue = Number(
    confirmed.reduce((acc, r) => acc + Number(r.totalAmount || 0), 0).toFixed(2)
  );

  return {
    maxCapacity: eventDoc.maxCapacity || 0,
    availableSpots: eventDoc.availableSpots || 0,
    occupiedSpots,
    occupancyRate,
    confirmedCount: confirmed.length,
    cancelledCount: cancelled.length,
    checkedInTickets,
    totalRevenue,
  };
}

// Punto de entrada de la Lambda: API Gateway la llama con POST /reports/generate.
// Busca el evento y sus reservas, genera el archivo, lo sube a S3 y devuelve el link de descarga.
exports.handler = async (event) => {
  const method = event.requestContext?.http?.method || 'GET';
  const rawPath = event.rawPath || '/';

  if (method === 'GET' && rawPath.endsWith('/health')) {
    return {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        status: 'ok',
        service: 'eventhub-report-generator',
        environment: process.env.ENVIRONMENT || 'prod',
        timestamp: new Date().toISOString(),
      }),
    };
  }

  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const { eventId, format = 'pdf' } = body;

    if (!eventId || !ObjectId.isValid(eventId)) {
      return {
        statusCode: 400,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ error: 'Valid eventId is required' }),
      };
    }

    const db = await getDb();
    const oid = new ObjectId(eventId);
    const eventDoc = await db.collection('events').findOne({ _id: oid });
    if (!eventDoc) {
      return {
        statusCode: 404,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ error: 'Event not found' }),
      };
    }

    const [reservations, checkedInTickets] = await Promise.all([
      db
        .collection('reservations')
        .aggregate([
          { $match: { event: oid } },
          {
            $lookup: {
              from: 'users',
              localField: 'attendee',
              foreignField: '_id',
              as: 'attendeeInfo',
            },
          },
          { $unwind: { path: '$attendeeInfo', preserveNullAndEmptyArrays: true } },
          { $sort: { createdAt: -1 } },
        ])
        .toArray(),
      db.collection('tickets').countDocuments({ event: oid, isUsed: true }),
    ]);

    const summary = computeSummary(eventDoc, reservations, checkedInTickets);
    const safeFormat = format === 'csv' ? 'csv' : 'pdf';
    const reportId = `rpt-${eventId.slice(-6)}-${Date.now()}`;
    const key = `reports/on-demand/${eventId}/${reportId}.${safeFormat}`;
    const bucket = process.env.ASSETS_BUCKET;

    const fileBody =
      safeFormat === 'csv'
        ? Buffer.from(buildCsvReport(eventDoc, reservations, summary), 'utf-8')
        : await buildPdfReport(eventDoc, reservations, summary);

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: fileBody,
        ContentType: safeFormat === 'csv' ? 'text/csv; charset=utf-8' : 'application/pdf',
      })
    );

    const downloadUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: 900 }
    );

    return {
      statusCode: 201,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        reportId,
        eventId,
        format: safeFormat,
        bucket,
        key,
        downloadUrl,
        summary,
        generatedAt: new Date().toISOString(),
      }),
    };
  } catch (err) {
    console.error('Report generation failed:', err);
    return {
      statusCode: 500,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ error: 'Report generation failed' }),
    };
  }
};

// Se exportan estas funciones solo para poder probarlas en los tests.
exports._internal = { buildCsvReport, buildPdfReport, computeSummary };
