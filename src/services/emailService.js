const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const config = require('../config');

let transporter = null;
const LOGO_CID = 'gympoint-logo@gympoint';
let cachedLogoAttachment = null;
let logoLookupDone = false;

/** True when EMAIL_FROM and SMTP credentials are set so we can send real email. */
function isEmailConfigured() {
  return Boolean(
    config.emailFrom &&
    config.smtpUser &&
    config.smtpPass
  );
}

function getTransporter() {
  if (transporter) return transporter;

  const isGmail = config.smtpHost === 'smtp.gmail.com';
  transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: config.smtpUser
      ? {
          user: config.smtpUser,
          pass: config.smtpPass,
        }
      : undefined,
    ...(isGmail && config.smtpPort === 587
      ? {
          secure: false,
          requireTLS: true,
          tls: { rejectUnauthorized: true },
        }
      : {}),
  });

  return transporter;
}

function getBrandLogoAttachment() {
  if (logoLookupDone) return cachedLogoAttachment;
  logoLookupDone = true;

  const candidatePaths = [
    process.env.EMAIL_LOGO_PATH,
    path.resolve(__dirname, '../../gympoint/src/assets/gympoint-logo.png'),
    path.resolve(__dirname, '../../gympoint/src/assets/gympoint-logo1.png'),
  ].filter(Boolean);

  const logoPath = candidatePaths.find((candidate) => {
    try {
      return fs.existsSync(candidate);
    } catch {
      return false;
    }
  });

  if (!logoPath) {
    cachedLogoAttachment = null;
    return cachedLogoAttachment;
  }

  cachedLogoAttachment = {
    filename: path.basename(logoPath),
    path: logoPath,
    cid: LOGO_CID,
  };
  return cachedLogoAttachment;
}

function buildBrandPayload(content) {
  const logoAttachment = getBrandLogoAttachment();
  return {
    html: brandWrapper(content, Boolean(logoAttachment)),
    attachments: logoAttachment ? [logoAttachment] : [],
  };
}

async function sendMail({ to, subject, html, attachments = [] }) {
  if (!isEmailConfigured()) {
    throw new Error(
      'Email is not configured. Set EMAIL_FROM, SMTP_USER, and SMTP_PASS in .env. ' +
      'In development, verification codes are logged to the server console.'
    );
  }
  const t = getTransporter();
  const fromAddress = config.emailFrom.includes('<')
    ? config.emailFrom
    : `GymPoint <${config.emailFrom}>`;
  try {
    await t.sendMail({
      from: fromAddress,
      to,
      subject,
      html,
      attachments,
    });
  } catch (err) {
    if (config.nodeEnv === 'development') {
      // eslint-disable-next-line no-console
      console.error('[GymPoint] Send mail error:', err.message);
      if (err.response) console.error('[GymPoint] SMTP response:', err.response);
    }
    throw err;
  }
}

function brandWrapper(content, hasInlineLogo = false) {
  const appName = 'GymPoint';
  const company = 'Rudransh Infotech Private Limited';
  const baseUrl = config.appBaseUrl || 'http://localhost:5173';
  return `
  <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0f172a; padding:24px; color:#e5e7eb;">
    <div style="max-width:560px;margin:0 auto;background:#020617;border-radius:16px;border:1px solid #1f2937;padding:24px;">
      <div style="text-align:center;margin-bottom:16px;">
        ${hasInlineLogo
          ? `<img src="cid:${LOGO_CID}" alt="GymPoint" style="width:44px;height:44px;object-fit:contain;display:inline-block;"/>`
          : `<div style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#22c55e,#0ea5e9);color:#ecfdf5;font-weight:700;font-size:18px;">G</div>`}
        <div style="margin-top:8px;font-size:20px;font-weight:700;color:#f9fafb;">${appName}</div>
      </div>
      ${content}
      <p style="margin-top:32px;font-size:11px;line-height:1.5;color:#9ca3af;text-align:center;">
        This email was sent by ${company} on behalf of ${appName}.<br/>
        If you did not request this, you can ignore this email.
      </p>
      <p style="margin-top:8px;font-size:11px;color:#4b5563;text-align:center;">
        ${baseUrl.replace(/\/$/, '')}
      </p>
    </div>
  </div>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function displayOrDash(value) {
  const text = typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  return text ? escapeHtml(text) : '-';
}

async function sendSupportTicketEmails({ ticket, source = 'support_popup' }) {
  if (!ticket || !ticket.email || !isEmailConfigured()) {
    return;
  }

  const supportTo = config.supportEmailTo;
  if (!supportTo) return;

  const submittedAt = ticket.created_at ? new Date(ticket.created_at) : new Date();
  const when = Number.isNaN(submittedAt.getTime()) ? new Date().toISOString() : submittedAt.toISOString();
  const ticketRef = ticket.id ? `#${String(ticket.id).slice(-8).toUpperCase()}` : 'N/A';

  const adminContent = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">New Support Ticket ${ticketRef}</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      A new ${escapeHtml(source)} ticket has been submitted from GymPoint.
    </p>
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.55;color:#d1d5db;">
      <tr><td style="padding:6px 0;color:#9ca3af;width:150px;">Subject</td><td style="padding:6px 0;">${displayOrDash(ticket.subject)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Category</td><td style="padding:6px 0;">${displayOrDash(ticket.category)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Priority</td><td style="padding:6px 0;">${displayOrDash(ticket.priority || 'medium')}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Name</td><td style="padding:6px 0;">${displayOrDash(ticket.name)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Email</td><td style="padding:6px 0;">${displayOrDash(ticket.email)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Phone</td><td style="padding:6px 0;">${displayOrDash(ticket.phone)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Gym Name</td><td style="padding:6px 0;">${displayOrDash(ticket.gym_name)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Company</td><td style="padding:6px 0;">${displayOrDash(ticket.company)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Preferred Contact</td><td style="padding:6px 0;">${displayOrDash(ticket.preferred_contact || 'email')}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Submitted At</td><td style="padding:6px 0;">${displayOrDash(when)}</td></tr>
    </table>
    <div style="margin-top:16px;padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#e5e7eb;font-size:13px;white-space:pre-wrap;">${displayOrDash(ticket.message)}</div>
  `;

  const adminEmailPayload = buildBrandPayload(adminContent);
  await sendMail({
    to: supportTo,
    subject: `GymPoint: New support ticket ${ticketRef}`,
    ...adminEmailPayload,
  });

  const ackContent = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">We received your support request</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      Hi ${escapeHtml(ticket.name || 'there')}, your request has been logged with reference <strong>${ticketRef}</strong>.
    </p>
    <p style="font-size:13px;color:#d1d5db;margin:0 0 10px;">Our team will review your request and reach out soon.</p>
    <div style="padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#d1d5db;font-size:13px;line-height:1.6;">
      <div><strong>Subject:</strong> ${displayOrDash(ticket.subject)}</div>
      <div><strong>Category:</strong> ${displayOrDash(ticket.category)}</div>
      <div><strong>Priority:</strong> ${displayOrDash(ticket.priority || 'medium')}</div>
      <div><strong>Preferred contact:</strong> ${displayOrDash(ticket.preferred_contact || 'email')}</div>
    </div>
  `;

  const ackEmailPayload = buildBrandPayload(ackContent);
  await sendMail({
    to: ticket.email,
    subject: `GymPoint support request received ${ticketRef}`,
    ...ackEmailPayload,
  });
}

async function sendVerificationEmail({ to, name, code }) {
  const isDev = config.nodeEnv === 'development';
  if (!isEmailConfigured()) {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log('\n[GymPoint] Email not configured. Verification code (use on verify-email page):');
      // eslint-disable-next-line no-console
      console.log(`  To: ${to}  |  Code: ${code}\n`);
      return;
    }
    throw new Error('Email is not configured. Set EMAIL_FROM, SMTP_USER, and SMTP_PASS in .env.');
  }
  const content = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">Verify your email address</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 12px;">Hi ${name || ''},</p>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      Thank you for registering with GymPoint. Use the verification code below to confirm your email address.
    </p>
    <div style="margin:24px 0;text-align:center;">
      <div style="display:inline-block;padding:12px 24px;border-radius:999px;background:#020617;border:1px solid #22c55e;">
        <span style="font-size:24px;letter-spacing:0.3em;color:#bbf7d0;font-weight:700;">${code}</span>
      </div>
      <p style="font-size:12px;color:#9ca3af;margin-top:8px;">This code is valid for 10 minutes.</p>
    </div>
    <p style="font-size:13px;color:#9ca3af;margin:0;">
      If you did not create an account, you can safely ignore this email.
    </p>
  `;
  const verificationPayload = buildBrandPayload(content);
  await sendMail({
    to,
    subject: 'Verify your email for GymPoint',
    ...verificationPayload,
  });
}

async function sendPasswordResetEmail({ to, name, code, resetUrl }) {
  const isDev = config.nodeEnv === 'development';
  if (!isEmailConfigured()) {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log('\n[GymPoint] Email not configured. Password reset code:');
      // eslint-disable-next-line no-console
      console.log(`  To: ${to}  |  Code: ${code}  |  Reset URL: ${resetUrl}\n`);
      return;
    }
    throw new Error('Email is not configured. Set EMAIL_FROM, SMTP_USER, and SMTP_PASS in .env.');
  }
  const content = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">Reset your password</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 12px;">Hi ${name || ''},</p>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      We received a request to reset the password for your GymPoint account.
    </p>
    <div style="margin:20px 0;text-align:center;">
      <div style="display:inline-block;padding:10px 22px;border-radius:999px;background:#020617;border:1px solid #3b82f6;">
        <span style="font-size:22px;letter-spacing:0.3em;color:#bfdbfe;font-weight:700;">${code}</span>
      </div>
      <p style="font-size:12px;color:#9ca3af;margin-top:8px;">This code is valid for 15 minutes.</p>
    </div>
    <p style="font-size:13px;color:#9ca3af;margin:0 0 16px;">
      You can also reset your password directly using this link:
      <br/>
      <a href="${resetUrl}" style="color:#60a5fa;text-decoration:none;">${resetUrl}</a>
    </p>
    <p style="font-size:13px;color:#6b7280;margin:0;">
      If you did not request a password reset, please ignore this email.
    </p>
  `;
  const resetPayload = buildBrandPayload(content);
  await sendMail({
    to,
    subject: 'GymPoint password reset',
    ...resetPayload,
  });
}

module.exports = {
  isEmailConfigured,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendSupportTicketEmails,
};

