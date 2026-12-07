const { Resend } = require('resend');
const { getConfig } = require('../config/env');

let resendClient;

function getResend() {
  const { email } = getConfig();
  if (!email.resendApiKey) return null;
  if (!resendClient) {
    resendClient = new Resend(email.resendApiKey);
  }
  return resendClient;
}

async function sendEmail({ to, subject, html, text }) {
  const { email, nodeEnv } = getConfig();
  if (nodeEnv === 'test') {
    return { id: 'test-email-id', mocked: true, to, subject };
  }

  const client = getResend();
  if (!client) {
    throw new Error('RESEND_API_KEY is not configured; cannot send real email');
  }

  const { data, error } = await client.emails.send({
    from: email.from,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text,
  });

  if (error) {
    throw new Error(`Resend email delivery failed: ${error.message || JSON.stringify(error)}`);
  }
  return data;
}

async function sendVerificationEmail({ to, name, token }) {
  const { urls } = getConfig();
  const verifyUrl = `${urls.frontend}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Verify your EventHub account',
    html: `
      <h2>Welcome to EventHub, ${name}!</h2>
      <p>Please verify your email address by clicking the link below (expires in 24 hours):</p>
      <p><a href="${verifyUrl}">Verify Email Address</a></p>
      <p>Or copy this URL: ${verifyUrl}</p>
    `,
    text: `Welcome to EventHub, ${name}! Verify your email here: ${verifyUrl}`,
  });
}

async function sendPasswordResetEmail({ to, name, token }) {
  const { urls } = getConfig();
  const resetUrl = `${urls.frontend}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'EventHub Password Reset Request',
    html: `
      <h2>Password Reset</h2>
      <p>Hi ${name}, we received a request to reset your EventHub password.</p>
      <p>This single-use link expires in 30 minutes:</p>
      <p><a href="${resetUrl}">Reset Password</a></p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `,
    text: `Reset your EventHub password (expires in 30 min): ${resetUrl}`,
  });
}

async function sendReservationConfirmationEmail({ to, name, eventTitle, eventDate, location, ticketCode, quantity }) {
  return sendEmail({
    to,
    subject: `Reservation Confirmed: ${eventTitle}`,
    html: `
      <h2>Your spot is confirmed!</h2>
      <p>Hi ${name}, your reservation for <strong>${eventTitle}</strong> is confirmed.</p>
      <ul>
        <li><strong>Date:</strong> ${new Date(eventDate).toLocaleString()}</li>
        <li><strong>Location:</strong> ${location}</li>
        <li><strong>Spots reserved:</strong> ${quantity}</li>
        <li><strong>Digital Ticket Code:</strong> <code>${ticketCode}</code></li>
      </ul>
      <p>View your QR ticket anytime inside EventHub under My Tickets.</p>
    `,
    text: `Reservation confirmed for ${eventTitle}. Ticket code: ${ticketCode}.`,
  });
}

async function sendCancellationEmail({ to, name, eventTitle, reason }) {
  return sendEmail({
    to,
    subject: `Reservation Cancelled: ${eventTitle}`,
    html: `
      <h2>Reservation Cancelled</h2>
      <p>Hi ${name}, your reservation for <strong>${eventTitle}</strong> has been cancelled.</p>
      ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
    `,
    text: `Your reservation for ${eventTitle} has been cancelled.`,
  });
}

async function sendEventReminderEmail({ to, name, eventTitle, eventDate, location }) {
  return sendEmail({
    to,
    subject: `Reminder: ${eventTitle} is coming up soon!`,
    html: `
      <h2>Upcoming Event Reminder</h2>
      <p>Hi ${name}, don't forget that <strong>${eventTitle}</strong> starts soon!</p>
      <ul>
        <li><strong>Date:</strong> ${new Date(eventDate).toLocaleString()}</li>
        <li><strong>Location:</strong> ${location}</li>
      </ul>
      <p>Have your digital QR ticket ready at check-in.</p>
    `,
    text: `Reminder: ${eventTitle} starts on ${new Date(eventDate).toLocaleString()} at ${location}.`,
  });
}

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendReservationConfirmationEmail,
  sendCancellationEmail,
  sendEventReminderEmail,
};
