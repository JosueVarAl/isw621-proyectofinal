const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { SSMClient, GetParametersByPathCommand } = require('@aws-sdk/client-ssm');
const { MongoClient } = require('mongodb');
const { Resend } = require('resend');

const region = process.env.AWS_REGION || 'us-east-1';
const s3 = new S3Client({ region });
const ssm = new SSMClient({ region });

let cachedParams = null;
let cachedMongoClient = null;

// Lee de SSM los secretos que necesita el cron (MongoDB y Resend) y los guarda en memoria.
async function getParams() {
  if (cachedParams) return cachedParams;
  const prefix = process.env.SSM_PREFIX || '/eventhub/prod';
  const result = {};
  let nextToken;

  do {
    const res = await ssm.send(
      new GetParametersByPathCommand({
        Path: prefix,
        Recursive: true,
        WithDecryption: true,
        NextToken: nextToken,
      })
    );
    for (const p of res.Parameters || []) {
      result[p.Name.split('/').pop()] = p.Value;
    }
    nextToken = res.NextToken;
  } while (nextToken);

  cachedParams = result;
  return result;
}

// Abre la conexión a MongoDB una sola vez y la reutiliza.
async function getDb(uri) {
  if (!cachedMongoClient) {
    cachedMongoClient = new MongoClient(uri, { maxPoolSize: 5 });
    await cachedMongoClient.connect();
  }
  return cachedMongoClient.db();
}

// Arma el CSV diario de un organizador con la ocupación de cada uno de sus eventos.
function buildDailyCsv(dateTag, events) {
  const lines = [
    `# EventHub Automated Daily Summary (${dateTag})`,
    'eventId,title,status,startDate,maxCapacity,availableSpots,occupiedSpots,occupancyPct',
  ];
  for (const ev of events) {
    const occupied = Math.max(0, (ev.maxCapacity || 0) - (ev.availableSpots || 0));
    const pct = ev.maxCapacity > 0 ? ((occupied / ev.maxCapacity) * 100).toFixed(2) : '0.00';
    lines.push(
      [
        ev._id,
        `"${String(ev.title || '').replace(/"/g, '""')}"`,
        ev.status,
        new Date(ev.startDate).toISOString(),
        ev.maxCapacity,
        ev.availableSpots,
        occupied,
        pct,
      ].join(',')
    );
  }
  return lines.join('\n');
}

// Tarea 1 del cron: por cada organizador genera su reporte diario, lo sube a S3
// y le manda un correo con el link (RC-04).
async function runDailyOrganizerReports(db, resend, emailFrom, bucket, dateTag) {
  const organizers = await db
    .collection('users')
    .find({ role: { $in: ['organizer', 'administrator'] }, isActive: true })
    .toArray();

  const generated = [];

  for (const org of organizers) {
    const events = await db
      .collection('events')
      .find({ organizer: org._id })
      .sort({ startDate: 1 })
      .toArray();

    if (events.length === 0) continue;

    const csv = buildDailyCsv(dateTag, events);
    const reportId = `daily-${String(org._id).slice(-6)}-${dateTag}`;
    const key = `reports/scheduled/${dateTag}/${reportId}.csv`;

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: Buffer.from(csv, 'utf-8'),
        ContentType: 'text/csv; charset=utf-8',
      })
    );

    await db.collection('reportlogs').updateOne(
      { reportId },
      {
        $set: {
          reportId,
          organizer: org._id,
          type: 'scheduled',
          format: 'csv',
          bucket,
          s3Key: key,
          summary: { eventCount: events.length, dateTag },
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    if (resend && org.email) {
      await resend.emails
        .send({
          from: emailFrom,
          to: [org.email],
          subject: `EventHub Daily Report — ${dateTag}`,
          html: `
            <h2>Daily Event Summary (${dateTag})</h2>
            <p>Hi ${org.name}, your automated EventHub report covering <strong>${events.length}</strong> event(s) has been generated and stored in S3.</p>
            <p>S3 Key: <code>${key}</code></p>
            <p>Log in to your Organizer Dashboard to download the report.</p>
          `,
        })
        .catch((err) => console.error(`Email error for organizer ${org.email}:`, err.message));
    }

    generated.push({ organizerId: String(org._id), key, eventCount: events.length });
  }

  return generated;
}

// Tarea 2 del cron: manda recordatorio a quienes tienen reserva en un evento de las próximas 24 horas.
// Marca reminderSentAt para no mandar el mismo recordatorio dos veces (RF-10).
async function sendUpcomingEventReminders(db, resend, emailFrom) {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcomingEvents = await db
    .collection('events')
    .find({
      status: 'published',
      startDate: { $gt: now, $lte: in24h },
    })
    .toArray();

  let sentCount = 0;

  for (const ev of upcomingEvents) {
    const reservations = await db
      .collection('reservations')
      .aggregate([
        {
          $match: {
            event: ev._id,
            status: 'confirmed',
            reminderSentAt: null,
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'attendee',
            foreignField: '_id',
            as: 'attendeeInfo',
          },
        },
        { $unwind: '$attendeeInfo' },
      ])
      .toArray();

    for (const r of reservations) {
      if (resend && r.attendeeInfo?.email) {
        await resend.emails
          .send({
            from: emailFrom,
            to: [r.attendeeInfo.email],
            subject: `Reminder: ${ev.title} starts within 24 hours!`,
            html: `
              <h2>Upcoming Event Reminder</h2>
              <p>Hi ${r.attendeeInfo.name}, <strong>${ev.title}</strong> starts at <strong>${new Date(ev.startDate).toLocaleString()}</strong>.</p>
              <p>Location: ${ev.location}</p>
              <p>Please have your digital QR ticket ready at check-in.</p>
            `,
          })
          .catch((err) => console.error(`Reminder email error:`, err.message));
      }

      await db
        .collection('reservations')
        .updateOne({ _id: r._id }, { $set: { reminderSentAt: new Date() } });
      sentCount += 1;
    }
  }

  return sentCount;
}

// Punto de entrada: EventBridge Scheduler la ejecuta sola todos los días a las 11:00 PM (hora de Costa Rica).
exports.handler = async (event) => {
  const now = new Date();
  const dateTag = now.toISOString().slice(0, 10);
  const bucket = process.env.ASSETS_BUCKET;

  const params = await getParams();
  const db = await getDb(params.MONGODB_URI);
  const resend = params.RESEND_API_KEY ? new Resend(params.RESEND_API_KEY) : null;
  const emailFrom = params.EMAIL_FROM || 'EventHub <onboarding@resend.dev>';

  const [reports, remindersSent] = await Promise.all([
    runDailyOrganizerReports(db, resend, emailFrom, bucket, dateTag),
    sendUpcomingEventReminders(db, resend, emailFrom),
  ]);

  // Siempre guarda en S3 un registro de la ejecución: es la evidencia de que el cron corrió solo.
  const auditKey = `reports/scheduled/${dateTag}/cron-run-${now.getTime()}.json`;
  const result = {
    job: 'eventhub-daily-scheduled-jobs',
    executedAt: now.toISOString(),
    trigger: event,
    organizerReportsGenerated: reports.length,
    remindersSent,
    reports,
  };

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: auditKey,
      Body: JSON.stringify(result, null, 2),
      ContentType: 'application/json',
    })
  );

  console.log(JSON.stringify({ msg: 'Scheduled cron execution completed', auditKey, ...result }));
  return result;
};

// Se exporta solo para poder probarla en los tests.
exports._internal = { buildDailyCsv };
