const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const config = require('../config');
const { generateSubscriptionInvoiceNumber } = require('../utils/subscriptionInvoiceNumber');
const { generateOtpEmail, generateVerifyEmail } = require('./emailTemplates');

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

function buildBrandPayload(content, options = {}) {
  const maxWidth = typeof options.maxWidth === 'number' ? options.maxWidth : 560;
  const logoAttachment = getBrandLogoAttachment();
  let invoiceSupplierFooter = null;
  if (options.invoiceSupplierFooter && typeof options.invoiceSupplierFooter === 'object') {
    invoiceSupplierFooter = buildInvoiceSupplierFooterHtml(options.invoiceSupplierFooter);
  }
  return {
    html: brandWrapper(content, Boolean(logoAttachment), maxWidth, { invoiceSupplierFooter }),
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

function brandWrapper(content, hasInlineLogo = false, maxWidth = 700, wrapOptions = {}) {
  const appName = 'GymPoint';
  const company = 'Rudransh Infotech Private Limited';
  const baseUrl = config.appBaseUrl || 'https://gympoint.in';

  const { invoiceSupplierFooter = null } = wrapOptions;

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${appName}</title>
</head>

<body style="
  margin:0;
  padding:0;
  background:#eef3f8;
  font-family:Arial,Helvetica,sans-serif;
">

<table width="100%" cellpadding="0" cellspacing="0" border="0">
<tr>
<td align="center" style="padding:30px 15px;">

<table
  width="${maxWidth}"
  cellpadding="0"
  cellspacing="0"
  border="0"
  style="
    max-width:${maxWidth}px;
    background:#ffffff;
    border-radius:22px;
    overflow:hidden;
    box-shadow:0 12px 40px rgba(0,0,0,.12);
  "
>

<!-- HERO HEADER -->
<tr>
<td
  style="
    background:linear-gradient(135deg,#22c55e,#0f8d47);
    padding:50px 30px 70px;
    text-align:center;
    position:relative;
  "
>

${
  hasInlineLogo
    ? `
<img
  src="cid:${LOGO_CID}"
  alt="GymPoint"
  width="90"
  style="
    display:block;
    margin:auto;
    margin-bottom:15px;
  "
>
`
    : ''
}

<div
  style="
    color:#ffffff;
    font-size:42px;
    font-weight:800;
    line-height:1;
  "
>
GymPoint
</div>

<div
  style="
    color:#e8fff1;
    margin-top:10px;
    font-size:18px;
  "
>
Manage • Train • Grow
</div>

</td>
</tr>

<!-- CONTENT -->
<tr>
<td
  style="
    padding:50px 40px;
    background:#ffffff;
  "
>
${content}
</td>
</tr>

${invoiceSupplierFooter || ''}

<!-- SUPPORT SECTION -->
<tr>
<td
  style="
    padding:30px;
    background:#f8fafc;
    border-top:1px solid #e5e7eb;
    text-align:center;
  "
>

<h3
  style="
    margin:0 0 10px;
    font-size:24px;
    color:#111827;
  "
>
Need Help?
</h3>

<p
  style="
    margin:0 0 25px;
    color:#6b7280;
  "
>
Our support team is here for you.
</p>

<table
  width="100%"
  cellpadding="0"
  cellspacing="0"
  border="0"
>
<tr>

<td align="center">
<a
  href="mailto:support@gympoint.in"
  style="
    color:#16a34a;
    text-decoration:none;
    font-size:14px;
  "
>
support@gympoint.in
</a>
</td>

<td align="center">
<span
  style="
    color:#374151;
    font-size:14px;
  "
>
+91 98765 43210
</span>
</td>

<td align="center">
<a
  href="${baseUrl}"
  style="
    color:#16a34a;
    text-decoration:none;
    font-size:14px;
  "
>
www.gympoint.in
</a>
</td>

</tr>
</table>

</td>
</tr>

<!-- DARK FOOTER -->
<tr>
<td
  style="
    background:#111827;
    text-align:center;
    padding:30px;
  "
>

<div style="margin-bottom:18px;">

<a href="#" style="color:#fff;text-decoration:none;padding:0 8px;">
Facebook
</a>

<a href="#" style="color:#fff;text-decoration:none;padding:0 8px;">
Instagram
</a>

<a href="#" style="color:#fff;text-decoration:none;padding:0 8px;">
LinkedIn
</a>

</div>

<p
  style="
    margin:0;
    color:#d1d5db;
    font-size:13px;
  "
>
© ${new Date().getFullYear()} ${appName}. All rights reserved.
</p>

<p
  style="
    margin-top:8px;
    color:#9ca3af;
    font-size:12px;
  "
>
Powered by ${company}
</p>

</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
`;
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

const SUPPLIER_PUBLIC_BRAND = 'Rudransh Infotech Private Limited';

/** Email footer: legal supplier name, website, phone, support email (subscription invoice emails). */
function buildInvoiceSupplierFooterHtml(settings) {
  const s = settings || {};
  const siteRaw = s.website && String(s.website).trim() ? String(s.website).trim() : 'https://www.rudranshiinfotech.com';
  const supportMail =
    s.support_email && String(s.support_email).trim() ? String(s.support_email).trim() : 'support@rudranshiinfotech.com';
  const supportPhone = s.support_phone && String(s.support_phone).trim() ? String(s.support_phone).trim() : '';

  let href = siteRaw;
  if (!/^https?:\/\//i.test(href)) href = `https://${href.replace(/^\/+/, '')}`;
  const siteLabel = siteRaw.replace(/^https?:\/\//i, '');

  const chunks = [
    `<a href="${escapeHtml(href)}" style="color:#38bdf8;text-decoration:none;">${escapeHtml(siteLabel)}</a>`,
  ];
  if (supportPhone) {
    chunks.push(`<span style="color:#cbd5e1;">${escapeHtml(supportPhone)}</span>`);
  }
  chunks.push(
    `<a href="mailto:${escapeHtml(supportMail)}" style="color:#86efac;text-decoration:none;">${escapeHtml(supportMail)}</a>`,
  );

  return `
  <div style="margin-top:32px;padding-top:22px;border-top:1px solid #334155;text-align:center;">
    <div style="font-size:14px;font-weight:700;color:#f1f5f9;letter-spacing:0.02em;">${escapeHtml(SUPPLIER_PUBLIC_BRAND)}</div>
    <div style="margin-top:12px;font-size:12px;line-height:1.75;color:#94a3b8;">
      ${chunks.join('<span style="color:#475569;padding:0 8px;">·</span>')}
    </div>
    <p style="margin-top:14px;font-size:11px;line-height:1.55;color:#64748b;max-width:440px;margin-left:auto;margin-right:auto;">
      GymPoint is offered by Rudransh Infotech Private Limited. For billing questions, reply to this email or use the support details above.
    </p>
  </div>`;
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

async function sendVerificationEmail({ to, name, code, verificationUrl, expiryMinutes = 10 }) {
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

  const resolvedUrl = verificationUrl || `${config.appBaseUrl}/verify-email`;
  const html = generateOtpEmail({ name, otp: code, verificationUrl: resolvedUrl, expiryMinutes });

  await sendMail({
    to,
    subject: 'Verify your GymPoint email address',
    html,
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

async function sendAccountCredentialsEmail({ to, name, email, password, loginUrl, role, gymName }) {
  const isDev = config.nodeEnv === 'development';
  if (!isEmailConfigured()) {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log('\n[GymPoint] Email not configured. Account credentials email:');
      // eslint-disable-next-line no-console
      console.log(`  To: ${to} | Email: ${email} | Password: ${password} | Login: ${loginUrl}\n`);
      return;
    }
    throw new Error('Email is not configured. Set EMAIL_FROM, SMTP_USER, and SMTP_PASS in .env.');
  }

  const content = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">Your GymPoint account is ready</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 12px;">Hi ${escapeHtml(name || 'there')},</p>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      A Gym admin created a ${escapeHtml(role || 'member')} account for you${gymName ? ` at <strong>${escapeHtml(gymName)}</strong>` : ''}.
    </p>
    <div style="padding:14px;border:1px solid #1f2937;border-radius:12px;background:#0b1220;color:#d1d5db;font-size:13px;line-height:1.7;">
      <div><strong>Email:</strong> ${escapeHtml(email)}</div>
      <div><strong>Temporary password:</strong> ${escapeHtml(password)}</div>
    </div>
    <div style="margin-top:18px;text-align:center;">
      <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#22c55e,#0ea5e9);color:#0b1220;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:700;">
        Sign in to GymPoint
      </a>
      <p style="font-size:12px;color:#9ca3af;margin-top:10px;">
        If the button doesn’t work, open this link:<br/>
        <a href="${loginUrl}" style="color:#60a5fa;text-decoration:none;word-break:break-all;">${loginUrl}</a>
      </p>
    </div>
    <p style="font-size:12px;color:#6b7280;margin:16px 0 0;">
      For security, please change your password after signing in.
    </p>
  `;

  const payload = buildBrandPayload(content);
  await sendMail({
    to,
    subject: 'GymPoint: Your login details',
    ...payload,
  });
}

async function sendSalesMeetingRequestEmails({ lead }) {
  if (!lead || !lead.email) return;
  if (!isEmailConfigured()) return;
  const supportTo = config.supportEmailTo;
  if (!supportTo) return;

  const submittedAt = lead.created_at ? new Date(lead.created_at) : new Date();
  const when = Number.isNaN(submittedAt.getTime()) ? new Date().toISOString() : submittedAt.toISOString();
  const ref = lead.id ? `#${String(lead.id).slice(-8).toUpperCase()}` : 'N/A';

  const adminContent = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">New Meeting Request ${ref}</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      A new sales/meeting request was submitted from the Gym Plans page.
    </p>
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.55;color:#d1d5db;">
      <tr><td style="padding:6px 0;color:#9ca3af;width:160px;">Name</td><td style="padding:6px 0;">${displayOrDash(lead.name)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Email</td><td style="padding:6px 0;">${displayOrDash(lead.email)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Phone</td><td style="padding:6px 0;">${displayOrDash(lead.phone)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Gym / Company</td><td style="padding:6px 0;">${displayOrDash(lead.gym_name)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Plan interest</td><td style="padding:6px 0;">${displayOrDash(lead.plan_interest)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Preferred time</td><td style="padding:6px 0;">${displayOrDash(lead.preferred_datetime)}</td></tr>
      <tr><td style="padding:6px 0;color:#9ca3af;">Submitted At</td><td style="padding:6px 0;">${displayOrDash(when)}</td></tr>
    </table>
    <div style="margin-top:16px;padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#e5e7eb;font-size:13px;white-space:pre-wrap;">${displayOrDash(lead.message)}</div>
  `;
  const adminEmailPayload = buildBrandPayload(adminContent);
  await sendMail({
    to: supportTo,
    subject: `GymPoint: Meeting request ${ref}`,
    ...adminEmailPayload,
  });

  const ackContent = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">We received your meeting request</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 16px;">
      Hi ${escapeHtml(lead.name || 'there')}, thanks for reaching out. Our team will contact you shortly.
    </p>
    <div style="padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#d1d5db;font-size:13px;line-height:1.6;">
      <div><strong>Reference:</strong> ${escapeHtml(ref)}</div>
      <div><strong>Plan interest:</strong> ${displayOrDash(lead.plan_interest)}</div>
      <div><strong>Preferred time:</strong> ${displayOrDash(lead.preferred_datetime)}</div>
    </div>
  `;
  const ackEmailPayload = buildBrandPayload(ackContent);
  await sendMail({
    to: lead.email,
    subject: `GymPoint: We received your request ${ref}`,
    ...ackEmailPayload,
  });
}

function formatInrFromPaise(paise) {
  const n = Number(paise);
  if (!Number.isFinite(n)) return '-';
  const rupees = n / 100;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(rupees);
  } catch {
    return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
  }
}

function formatInrFromPaiseDecimals(paise) {
  const n = Number(paise);
  if (!Number.isFinite(n)) return '-';
  const rupees = n / 100;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(rupees);
  } catch {
    return `₹${rupees.toFixed(2)}`;
  }
}

/** Always prefix with the rupee symbol (en-IN grouping). */
function formatInrPaiseSymbol(paise, fractionDigits = 2) {
  const n = Number(paise);
  if (!Number.isFinite(n)) return '₹—';
  const rupees = n / 100;
  const fd = Math.max(0, Math.min(4, Math.round(fractionDigits)));
  try {
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: fd,
      maximumFractionDigits: fd,
    }).format(rupees);
    return `₹${formatted}`;
  } catch {
    return `₹${rupees.toFixed(fd)}`;
  }
}

function formatInvoiceDate(d) {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return '-';
  try {
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}

function addDaysDate(d, days) {
  const dt = d instanceof Date ? new Date(d.getTime()) : new Date(d);
  if (Number.isNaN(dt.getTime())) return new Date();
  dt.setUTCDate(dt.getUTCDate() + Number(days) || 0);
  return dt;
}

function nl2brEscaped(text) {
  return escapeHtml(text || '')
    .split('\n')
    .join('<br/>');
}

/**
 * Tax invoice HTML: GymPoint-branded header (logo), supplier block, ₹ amounts, deterministic invoice no.
 */
function buildSubscriptionInvoiceEmailHtml(settings, ctx) {
  const s = settings || {};
  const totalPaise = Number(ctx.amountPaise);
  const gstEnabled = Boolean(s.gst_enabled);
  const gstRate = Math.max(0, Math.min(0.4, (Number(s.gst_rate_percent) || 18) / 100));
  let subtotalPaise = totalPaise;
  let gstPaise = 0;
  if (gstEnabled && gstRate > 0 && Number.isFinite(totalPaise)) {
    subtotalPaise = Math.round(totalPaise / (1 + gstRate));
    gstPaise = Math.max(0, totalPaise - subtotalPaise);
  }

  const paidDate = ctx.paidAt instanceof Date ? ctx.paidAt : new Date(ctx.paidAt || Date.now());
  const durDays = Math.max(1, Math.min(3660, Number(ctx.durationDays) || 30));
  const periodEnd = addDaysDate(paidDate, durDays);
  const dueDays = Math.max(0, Math.min(90, Number(s.invoice_due_days) || 7));
  const dueDate = addDaysDate(paidDate, dueDays);
  const invNo = generateSubscriptionInvoiceNumber(ctx.orderId, ctx.paymentId, paidDate);
  const cycle =
    ctx.billingMode === 'yearly' ? 'Yearly' : ctx.billingMode === 'monthly' ? 'Monthly' : displayOrDash(ctx.billingMode);

  const hasLogo = Boolean(getBrandLogoAttachment());
  const logoCell = hasLogo
    ? `<img src="cid:${LOGO_CID}" alt="GymPoint" width="52" height="52" style="display:block;border-radius:12px;background:#fff;padding:5px;object-fit:contain;"/>`
    : `<div style="width:52px;height:52px;border-radius:12px;background:linear-gradient(135deg,#22c55e,#0ea5e9);color:#ecfdf5;font-weight:800;font-size:22px;line-height:52px;text-align:center;">G</div>`;

  const supplierLines = [
    escapeHtml(s.legal_name || 'RUDRANSH INFOTECH PRIVATE LIMITED'),
    escapeHtml(s.registered_office || ''),
    s.company_gstin ? `Company GSTIN: ${escapeHtml(s.company_gstin)}` : '',
  ]
    .filter(Boolean)
    .join('<br/>');

  const summaryRows = gstEnabled
    ? [
        ['Taxable value (excl. GST)', formatInrPaiseSymbol(subtotalPaise, 2)],
        [`Integrated tax @ ${(gstRate * 100).toFixed(0)}% (GST)`, formatInrPaiseSymbol(gstPaise, 2)],
        ['Total amount (incl. GST)', formatInrPaiseSymbol(totalPaise, 2)],
      ]
    : [
        ['Taxable value', formatInrPaiseSymbol(totalPaise, 2)],
        ['GST', 'NIL (not shown separately)'],
        ['Total amount (incl. taxes)', formatInrPaiseSymbol(totalPaise, 2)],
      ];

  const summaryRowsHtml = summaryRows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:10px 12px;border:1px solid #334155;color:#cbd5e1;">${escapeHtml(k)}</td>` +
        `<td style="padding:10px 12px;border:1px solid #334155;color:#f8fafc;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(String(v))}</td></tr>`,
    )
    .join('');

  const notesTrim = String(s.notes_text || '').trim();
  const termsTrim = String(s.terms_text || '').trim();
  const notesSection = notesTrim
    ? `<h2 style="font-size:13px;color:#f8fafc;margin:20px 0 8px;font-weight:700;">Notes</h2>
      <div style="font-size:11px;line-height:1.65;color:#94a3b8;padding:12px 14px;border:1px solid #334155;border-radius:10px;background:#0b1220;margin-bottom:14px;">
        ${nl2brEscaped(notesTrim)}
      </div>`
    : '';
  const termsSection = termsTrim
    ? `<h2 style="font-size:13px;color:#f8fafc;margin:20px 0 8px;font-weight:700;">Terms &amp; conditions</h2>
      <div style="font-size:11px;line-height:1.65;color:#94a3b8;padding:12px 14px;border:1px solid #334155;border-radius:10px;background:#0b1220;margin-bottom:4px;">
        ${nl2brEscaped(termsTrim)}
      </div>`
    : '';

  return `
    <div style="margin-top:8px;padding:0;">
      <div style="border-radius:14px;border:1px solid #334155;overflow:hidden;background:#0b1220;">
        <table role="presentation" width="100%" style="border-collapse:collapse;background:linear-gradient(135deg,#022c22 0%,#0f172a 55%,#14532d 100%);">
          <tr>
            <td style="padding:20px 22px;">
              <table role="presentation" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td style="vertical-align:middle;width:64px;">${logoCell}</td>
                  <td style="vertical-align:middle;padding-left:6px;">
                    <div style="font-size:22px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.15;">GymPoint</div>
                    <div style="font-size:12px;color:#86efac;margin-top:6px;font-weight:600;">Subscription tax invoice</div>
                    <div style="font-size:11px;color:#94a3b8;margin-top:4px;">Original for recipient · INR (₹)</div>
                  </td>
                  <td style="vertical-align:middle;text-align:right;font-size:11px;color:#cbd5e1;line-height:1.55;">
                    <div style="color:#64748b;text-transform:uppercase;letter-spacing:0.08em;font-size:10px;">Invoice no.</div>
                    <div style="font-family:ui-monospace,monospace;font-size:12px;font-weight:700;color:#f1f5f9;word-break:break-all;margin-top:4px;">${escapeHtml(invNo)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <div style="padding:20px 22px 22px;">
          <div style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">Supplier</div>
          <div style="font-size:12px;line-height:1.65;color:#e2e8f0;margin-bottom:18px;padding:12px 14px;border-radius:10px;border:1px solid #1e293b;background:#020617;">
            ${supplierLines}
          </div>

          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;color:#e2e8f0;margin-bottom:18px;">
            <tr>
              <td style="padding:5px 0;color:#94a3b8;width:44%;">Invoice date</td>
              <td style="padding:5px 0;font-weight:600;">${escapeHtml(formatInvoiceDate(paidDate))}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#94a3b8;">Due date</td>
              <td style="padding:5px 0;">${escapeHtml(formatInvoiceDate(dueDate))}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#94a3b8;">Place of supply</td>
              <td style="padding:5px 0;">India</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#94a3b8;vertical-align:top;">Currency</td>
              <td style="padding:5px 0;">Indian Rupee (₹)</td>
            </tr>
          </table>

          <h2 style="font-size:13px;color:#f8fafc;margin:0 0 8px;font-weight:700;">Bill to</h2>
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;line-height:1.55;color:#d1d5db;margin-bottom:18px;">
            <tr><td style="padding:4px 0;color:#94a3b8;width:38%;">Client / gym</td><td style="padding:4px 0;">${displayOrDash(ctx.gymName)}</td></tr>
            <tr><td style="padding:4px 0;color:#94a3b8;">Contact</td><td style="padding:4px 0;">${displayOrDash(ctx.contactName)}</td></tr>
            <tr><td style="padding:4px 0;color:#94a3b8;">Email</td><td style="padding:4px 0;">${displayOrDash(ctx.contactEmail)}</td></tr>
            <tr><td style="padding:4px 0;color:#94a3b8;">Phone</td><td style="padding:4px 0;">${displayOrDash(ctx.contactPhone)}</td></tr>
            <tr><td style="padding:4px 0;color:#94a3b8;vertical-align:top;">Address</td><td style="padding:4px 0;">${displayOrDash(ctx.gymAddress)}</td></tr>
            <tr><td style="padding:4px 0;color:#94a3b8;">Client GSTIN</td><td style="padding:4px 0;">${displayOrDash(ctx.clientGstin)}</td></tr>
          </table>

          <h2 style="font-size:13px;color:#f8fafc;margin:0 0 8px;font-weight:700;">Line items</h2>
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;">
            <thead>
              <tr style="background:#1e293b;">
                <th style="padding:9px 8px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Description</th>
                <th style="padding:9px 8px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Plan</th>
                <th style="padding:9px 8px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Cycle</th>
                <th style="padding:9px 8px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Period start</th>
                <th style="padding:9px 8px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Period end</th>
                <th style="padding:9px 8px;border:1px solid #334155;text-align:right;color:#f1f5f9;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;">GymPoint SaaS subscription</td>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;">${displayOrDash(ctx.planName)}</td>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;">${cycle}</td>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;">${escapeHtml(formatInvoiceDate(paidDate))}</td>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;">${escapeHtml(formatInvoiceDate(periodEnd))}</td>
                <td style="padding:9px 8px;border:1px solid #334155;color:#e2e8f0;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(formatInrPaiseSymbol(totalPaise, 2))}</td>
              </tr>
            </tbody>
          </table>

          <h2 style="font-size:13px;color:#f8fafc;margin:0 0 8px;font-weight:700;">Amount summary</h2>
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;">
            <thead>
              <tr style="background:#1e293b;">
                <th style="padding:9px 12px;border:1px solid #334155;text-align:left;color:#f1f5f9;">Particulars</th>
                <th style="padding:9px 12px;border:1px solid #334155;text-align:right;color:#f1f5f9;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>${summaryRowsHtml}</tbody>
          </table>

          <h2 style="font-size:13px;color:#f8fafc;margin:0 0 8px;font-weight:700;">Payment reference</h2>
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:12px;color:#d1d5db;margin-bottom:8px;">
            <tr><td style="padding:5px 0;color:#94a3b8;width:40%;">Mode</td><td style="padding:5px 0;">Online · Razorpay</td></tr>
            <tr><td style="padding:5px 0;color:#94a3b8;">Status</td><td style="padding:5px 0;color:#86efac;font-weight:600;">Paid</td></tr>
            <tr><td style="padding:5px 0;color:#94a3b8;vertical-align:top;">Razorpay order ID</td><td style="padding:5px 0;font-family:ui-monospace,monospace;font-size:11px;word-break:break-all;">${displayOrDash(ctx.orderId)}</td></tr>
            <tr><td style="padding:5px 0;color:#94a3b8;vertical-align:top;">Razorpay payment ID</td><td style="padding:5px 0;font-family:ui-monospace,monospace;font-size:11px;word-break:break-all;">${displayOrDash(ctx.paymentId)}</td></tr>
          </table>

          ${notesSection}
          ${termsSection}
        </div>
      </div>
    </div>
  `;
}

async function sendSubscriptionPaymentSuccessEmail({
  to,
  name,
  gymName,
  planName,
  amountPaise,
  paidAt,
  subscriptionExpiry,
  orderId,
  paymentId,
  invoiceSettings,
  billingMode,
  durationDays,
  gymAddress,
  contactPhone,
  clientGstin,
}) {
  if (!to) return;
  if (!isEmailConfigured()) return;

  const when = paidAt ? new Date(paidAt) : new Date();
  const whenIso = Number.isNaN(when.getTime()) ? new Date().toISOString() : when.toISOString();
  const exp = subscriptionExpiry ? new Date(subscriptionExpiry) : null;
  const expIso = exp && !Number.isNaN(exp.getTime()) ? exp.toISOString().slice(0, 10) : null;

  let invoiceBlock = '';
  if (invoiceSettings && typeof invoiceSettings === 'object') {
    invoiceBlock = buildSubscriptionInvoiceEmailHtml(invoiceSettings, {
      gymName,
      contactName: name,
      contactEmail: to,
      contactPhone,
      gymAddress,
      clientGstin: clientGstin || null,
      planName,
      billingMode: billingMode || 'monthly',
      durationDays,
      amountPaise,
      orderId,
      paymentId,
      paidAt: when,
    });
  }

  const content = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">Subscription activated</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 14px;">
      Hi ${escapeHtml(name || 'there')}, your payment was successful and your GymPoint subscription is now active.
    </p>
    <div style="padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#d1d5db;font-size:13px;line-height:1.6;">
      <div><strong>Gym:</strong> ${displayOrDash(gymName)}</div>
      <div><strong>Plan:</strong> ${displayOrDash(planName)}</div>
      <div><strong>Amount:</strong> ${escapeHtml(formatInrPaiseSymbol(amountPaise, 2))}</div>
      <div><strong>Paid at:</strong> ${displayOrDash(whenIso)}</div>
      <div><strong>Valid until:</strong> ${displayOrDash(expIso)}</div>
      <div><strong>Order ID:</strong> ${displayOrDash(orderId)}</div>
      <div><strong>Payment ID:</strong> ${displayOrDash(paymentId)}</div>
    </div>
    ${invoiceBlock}
    ${
      invoiceBlock
        ? `<p style="font-size:13px;color:#9ca3af;margin:16px 0 0;">
      Your tax invoice is included above. You can also download a PDF from <strong>Billing → Payment history</strong> in your dashboard.
    </p>`
        : ''
    }
    <p style="font-size:13px;color:#9ca3af;margin:${invoiceBlock ? '12px' : '16px'} 0 0;">
      If you have any billing questions, reply to this email and our team will help.
    </p>
  `;

  const payload = buildBrandPayload(content, {
    maxWidth: invoiceBlock ? 680 : 560,
    invoiceSupplierFooter: invoiceBlock && invoiceSettings ? invoiceSettings : undefined,
  });
  await sendMail({
    to,
    subject: invoiceBlock ? 'GymPoint: Your subscription invoice & receipt' : 'GymPoint: Subscription activated',
    ...payload,
  });
}

async function sendSubscriptionPaymentFailedEmail({
  to,
  name,
  gymName,
  orderId,
  status,
  reason,
}) {
  if (!to) return;
  if (!isEmailConfigured()) return;

  const content = `
    <h1 style="font-size:20px;color:#f9fafb;margin-bottom:12px;">Payment update</h1>
    <p style="font-size:14px;color:#e5e7eb;margin:0 0 14px;">
      Hi ${escapeHtml(name || 'there')}, we couldn’t complete your subscription payment.
    </p>
    <div style="padding:14px;border:1px solid #1f2937;border-radius:10px;background:#0b1220;color:#d1d5db;font-size:13px;line-height:1.6;">
      <div><strong>Gym:</strong> ${displayOrDash(gymName)}</div>
      <div><strong>Status:</strong> ${displayOrDash(status)}</div>
      <div><strong>Order ID:</strong> ${displayOrDash(orderId)}</div>
      <div><strong>Reason:</strong> ${displayOrDash(reason)}</div>
    </div>
    <p style="font-size:13px;color:#9ca3af;margin:16px 0 0;">
      You can retry from your dashboard billing screen. If you need help, reply to this email.
    </p>
  `;

  const payload = buildBrandPayload(content);
  await sendMail({
    to,
    subject: 'GymPoint: Payment was not completed',
    ...payload,
  });
}

module.exports = {
  isEmailConfigured,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendSupportTicketEmails,
  sendAccountCredentialsEmail,
  sendSalesMeetingRequestEmails,
  sendSubscriptionPaymentSuccessEmail,
  sendSubscriptionPaymentFailedEmail,
};

