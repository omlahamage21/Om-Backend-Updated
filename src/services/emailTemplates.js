/**
 * emailTemplates.js
 * Premium GymPoint email templates — Stripe / Linear / Clerk quality.
 * Production-ready for Nodemailer. Pure inline-CSS, table-based HTML.
 *
 * Exports:
 *   generateOtpEmail({ name, otp, verificationUrl, expiryMinutes })
 *   generateVerifyEmail({ name, verificationUrl })
 */

'use strict';

/* ─── helpers ─────────────────────────────────────────────────────────────── */

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ─── shared design tokens ────────────────────────────────────────────────── */

const T = {
  green:       '#16A34A',
  greenMid:    '#22C55E',
  greenLight:  '#15803D',
  greenBg:     '#F0FDF4',
  greenBorder: '#BBF7D0',
  greenDim:    '#DCFCE7',
  greenText:   '#14532D',
  white:       '#FFFFFF',
  body:        '#F8FAFC',
  card:        '#FFFFFF',
  textPrimary: '#0F172A',
  textSecond:  '#475569',
  textMuted:   '#94A3B8',
  border:      '#E2E8F0',
  dark:        '#0F172A',
  darkCard:    '#1E293B',
  radius:      '20px',
  font:        "'Inter', 'Segoe UI', Arial, sans-serif",
};

/* ─── outer shell (email-client safe wrapper) ─────────────────────────────── */

function shell(innerTable, year) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta http-equiv="X-UA-Compatible" content="IE=edge"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <title>GymPoint Email Verification</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings>
    <o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch>
  </o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
    body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
    table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}
    img{-ms-interpolation-mode:bicubic;border:0;outline:none;text-decoration:none}
    body{margin:0!important;padding:0!important;width:100%!important}
    a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
    @media screen and (max-width:600px){
      .email-container{width:100%!important;max-width:100%!important}
      .otp-digit{width:36px!important;height:44px!important;font-size:22px!important}
      .cta-btn{display:block!important;width:100%!important;text-align:center!important}
      .support-col{display:block!important;width:100%!important;text-align:center!important;padding:6px 0!important}
      .hero-pad{padding:36px 20px 56px!important}
      .content-pad{padding:36px 20px!important}
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${T.body};font-family:${T.font};">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
  style="background-color:${T.body};margin:0;padding:0;">
<tr><td align="center" style="padding:32px 16px 48px;">

${innerTable}

</td></tr>
</table>

</body></html>`;
}

/* ─── HEADER ──────────────────────────────────────────────────────────────── */

function headerHtml() {
  return `
<!-- HEADER -->
<tr>
  <td style="background:linear-gradient(135deg,${T.greenLight} 0%,${T.green} 40%,${T.greenMid} 100%);
             padding:48px 40px 64px;text-align:center;border-radius:${T.radius} ${T.radius} 0 0;
             position:relative;overflow:hidden;" class="hero-pad">

    <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center"><![endif]-->

    <!-- Abstract decorative circles (VML fallback for Outlook) -->
    <!--[if mso]>
    <v:oval xmlns:v="urn:schemas-microsoft-com:vml" style="position:absolute;width:300px;height:300px;top:-80px;right:-80px;" filled="true" stroked="false">
      <v:fill type="solid" color="#15803D"/>
    </v:oval>
    <![endif]-->

    <!-- Logo mark -->
    <div style="display:inline-block;background:rgba(255,255,255,0.15);border-radius:18px;
                padding:14px 20px;margin-bottom:20px;backdrop-filter:blur(8px);
                border:1.5px solid rgba(255,255,255,0.25);">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="vertical-align:middle;padding-right:10px;">
            <!-- Dumbbell SVG icon -->
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="2" y="13" width="6" height="6" rx="2" fill="white" fill-opacity="0.9"/>
              <rect x="24" y="13" width="6" height="6" rx="2" fill="white" fill-opacity="0.9"/>
              <rect x="6" y="11" width="4" height="10" rx="1.5" fill="white"/>
              <rect x="22" y="11" width="4" height="10" rx="1.5" fill="white"/>
              <rect x="10" y="14.5" width="12" height="3" rx="1.5" fill="white" fill-opacity="0.85"/>
            </svg>
          </td>
          <td style="vertical-align:middle;">
            <span style="font-family:${T.font};font-size:22px;font-weight:800;color:#FFFFFF;
                         letter-spacing:-0.03em;line-height:1;">GymPoint</span>
          </td>
        </tr>
      </table>
    </div>

    <div style="font-family:${T.font};font-size:13px;font-weight:500;color:rgba(255,255,255,0.75);
                letter-spacing:0.12em;text-transform:uppercase;margin-top:4px;">
      Manage&nbsp;•&nbsp;Train&nbsp;•&nbsp;Grow
    </div>

    <!--[if mso]></td></tr></table><![endif]-->
  </td>
</tr>`;
}

/* ─── HERO SECTION ────────────────────────────────────────────────────────── */

function heroHtml(name) {
  const safeName = esc(name || 'there');
  return `
<!-- HERO CONTENT -->
<tr>
  <td style="background:${T.card};padding:48px 48px 32px;" class="content-pad">

    <!-- Shield icon -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
      <tr>
        <td align="center" style="padding-bottom:28px;">
          <div style="display:inline-block;background:${T.greenBg};border-radius:50%;
                      width:80px;height:80px;line-height:80px;text-align:center;
                      border:2px solid ${T.greenBorder};">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-top:20px;">
              <path d="M20 4L6 9.5V20C6 27.7 12.2 34.9 20 36.5C27.8 34.9 34 27.7 34 20V9.5L20 4Z"
                    fill="${T.greenBg}" stroke="${T.green}" stroke-width="2" stroke-linejoin="round"/>
              <path d="M14 20L18 24L26 16" stroke="${T.green}" stroke-width="2.5"
                    stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        </td>
      </tr>
    </table>

    <!-- Heading -->
    <h1 style="font-family:${T.font};font-size:30px;font-weight:800;color:${T.textPrimary};
               margin:0 0 8px;text-align:center;letter-spacing:-0.03em;line-height:1.2;">
      Verify Your Email
    </h1>

    <p style="font-family:${T.font};font-size:16px;font-weight:600;color:${T.green};
              margin:0 0 24px;text-align:center;">
      Welcome to GymPoint!
    </p>

    <p style="font-family:${T.font};font-size:15px;color:${T.textSecond};
              margin:0 0 12px;line-height:1.7;">
      Hello <strong style="color:${T.textPrimary};">${safeName}</strong>,
    </p>

    <p style="font-family:${T.font};font-size:15px;color:${T.textSecond};
              margin:0 0 12px;line-height:1.7;">
      Thank you for joining GymPoint.

Use the One-Time Password (OTP) below to verify your email address and complete your registration.
    </p>

    <p style="font-family:${T.font};font-size:15px;color:${T.textSecond};
              margin:0 0 32px;line-height:1.7;">
      Enter this OTP on the GymPoint registration page. Never share this code with anyone.
    </p>

  </td>
</tr>`;
}

/* ─── OTP CARD ────────────────────────────────────────────────────────────── */

function otpCardHtml(otp, expiryMinutes) {
  const digits = String(otp).split('');
  const safeExpiry = esc(String(expiryMinutes || 10));

  const digitCells = digits.map((d) => `
    <td style="padding:0 4px;">
      <div class="otp-digit"
           style="display:inline-block;width:44px;height:54px;line-height:54px;
                  text-align:center;background:${T.greenBg};border:2px solid ${T.greenBorder};
                  border-radius:12px;font-family:${T.font};font-size:28px;font-weight:800;
                  color:${T.greenText};letter-spacing:0;">
        ${esc(d)}
      </div>
    </td>`).join('');

  return `
<!-- OTP CARD -->
<tr>
  <td style="background:${T.card};padding:0 48px 36px;" class="content-pad">

    <div style="background:${T.card};border:1.5px solid ${T.greenBorder};border-radius:16px;
                padding:32px 24px;text-align:center;
                box-shadow:0 2px 16px rgba(22,163,74,0.08);">

      <p style="font-family:${T.font};font-size:13px;font-weight:600;color:${T.textMuted};
                margin:0 0 20px;letter-spacing:0.06em;text-transform:uppercase;">
        Your one-time verification code
      </p>

      <!-- OTP digits -->
      <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><![endif]-->
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"
             style="margin:0 auto;">
        <tr>
          ${digitCells}
        </tr>
      </table>
      <!--[if mso]></tr></table><![endif]-->

      <!-- Expiry notice -->
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"
             style="margin:20px auto 0;">
        <tr>
          <td style="vertical-align:middle;padding-right:6px;">
            <!-- Clock icon -->
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;">
              <circle cx="7" cy="7" r="6" stroke="${T.textMuted}" stroke-width="1.5"/>
              <path d="M7 4V7L9 9" stroke="${T.textMuted}" stroke-width="1.5"
                    stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </td>
          <td style="vertical-align:middle;">
            <span style="font-family:${T.font};font-size:13px;color:${T.textMuted};">
              Valid for <strong style="color:${T.textPrimary};">${safeExpiry} minutes</strong>
            </span>
          </td>
        </tr>
      </table>

      <!-- Warning -->
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"
             style="margin:10px auto 0;">
        <tr>
          <td style="vertical-align:middle;padding-right:6px;">
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;">
              <path d="M6.5 1L1 11.5H12L6.5 1Z" fill="#FEF9C3" stroke="#EAB308"
                    stroke-width="1.2" stroke-linejoin="round"/>
              <path d="M6.5 5.5V8" stroke="#EAB308" stroke-width="1.2" stroke-linecap="round"/>
              <circle cx="6.5" cy="9.5" r="0.6" fill="#EAB308"/>
            </svg>
          </td>
          <td style="vertical-align:middle;">
            <span style="font-family:${T.font};font-size:12px;color:${T.textMuted};">
              Never share this code with anyone
            </span>
          </td>
        </tr>
      </table>

    </div>
  </td>
</tr>`;
}

/* ─── SECURITY NOTICE ─────────────────────────────────────────────────────── */

function securityNoticeHtml() {
  return `
<!-- SECURITY NOTICE -->
<tr>
  <td style="background:${T.card};padding:0 48px 40px;" class="content-pad">

    <div style="background:${T.greenBg};border:1.5px solid ${T.greenBorder};
                border-radius:14px;padding:20px 24px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td style="vertical-align:top;width:36px;padding-top:2px;">
            <!-- Shield icon -->
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
                 xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L4 6V12C4 16.4 7.4 20.5 12 21.5C16.6 20.5 20 16.4 20 12V6L12 2Z"
                    fill="${T.greenDim}" stroke="${T.green}" stroke-width="1.5"
                    stroke-linejoin="round"/>
              <path d="M9 12L11 14L15 10" stroke="${T.green}" stroke-width="1.75"
                    stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </td>
          <td style="vertical-align:top;padding-left:12px;">
            <p style="font-family:${T.font};font-size:13px;font-weight:700;
                      color:${T.greenText};margin:0 0 6px;">
              Didn't request this?
            </p>
            <p style="font-family:${T.font};font-size:13px;color:#166534;
                      margin:0;line-height:1.65;">
              If you did not request this verification, you can safely ignore this email.
              No changes will be made to your account unless verification is completed.
            </p>
          </td>
        </tr>
      </table>
    </div>

  </td>
</tr>`;
}

/* ─── SUPPORT SECTION ─────────────────────────────────────────────────────── */

function supportHtml() {
  return `
<!-- SUPPORT -->
<tr>
  <td style="background:#F8FAFC;border-top:1.5px solid ${T.border};padding:36px 48px;" class="content-pad">

    <h3 style="font-family:${T.font};font-size:18px;font-weight:700;color:${T.textPrimary};
               margin:0 0 6px;text-align:center;">
      Need Help?
    </h3>
    <p style="font-family:${T.font};font-size:14px;color:${T.textMuted};
              margin:0 0 24px;text-align:center;line-height:1.6;">
      Our support team is available to assist you.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
      <tr>
        <!-- Email -->
        <td class="support-col" align="center"
            style="vertical-align:top;width:33%;padding:0 8px;">
          <div style="background:${T.card};border:1.5px solid ${T.border};border-radius:12px;
                      padding:16px 12px;text-align:center;">
            <div style="margin-bottom:8px;">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"
                   xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;">
                <rect x="2" y="5" width="16" height="11" rx="2" stroke="${T.green}"
                      stroke-width="1.5"/>
                <path d="M2 7L10 12L18 7" stroke="${T.green}" stroke-width="1.5"
                      stroke-linecap="round"/>
              </svg>
            </div>
            <div style="font-family:${T.font};font-size:10px;font-weight:600;
                        color:${T.textMuted};letter-spacing:0.08em;text-transform:uppercase;
                        margin-bottom:4px;">Email</div>
            <a href="mailto:support@gympoint.in"
               style="font-family:${T.font};font-size:12px;color:${T.green};
                      text-decoration:none;font-weight:500;word-break:break-all;">
              support@gympoint.in
            </a>
          </div>
        </td>

        <!-- Phone -->
        <td class="support-col" align="center"
            style="vertical-align:top;width:33%;padding:0 8px;">
          <div style="background:${T.card};border:1.5px solid ${T.border};border-radius:12px;
                      padding:16px 12px;text-align:center;">
            <div style="margin-bottom:8px;">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"
                   xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;">
                <path d="M4 3H7.5L9 7L7 8.5C7.9 10.4 9.6 12.1 11.5 13L13 11L17 12.5V16
                         C15.5 16.3 8 15.5 4 8C3.5 6.5 3.7 4.5 4 3Z"
                      stroke="${T.green}" stroke-width="1.5" stroke-linejoin="round"/>
              </svg>
            </div>
            <div style="font-family:${T.font};font-size:10px;font-weight:600;
                        color:${T.textMuted};letter-spacing:0.08em;text-transform:uppercase;
                        margin-bottom:4px;">Phone</div>
            <span style="font-family:${T.font};font-size:12px;color:${T.textPrimary};
                         font-weight:500;">+91 98765 43210</span>
          </div>
        </td>

        <!-- Website -->
        <td class="support-col" align="center"
            style="vertical-align:top;width:33%;padding:0 8px;">
          <div style="background:${T.card};border:1.5px solid ${T.border};border-radius:12px;
                      padding:16px 12px;text-align:center;">
            <div style="margin-bottom:8px;">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"
                   xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;">
                <circle cx="10" cy="10" r="7.5" stroke="${T.green}" stroke-width="1.5"/>
                <path d="M10 2.5C10 2.5 7 6 7 10C7 14 10 17.5 10 17.5M10 2.5C10 2.5 13 6 13 10
                         C13 14 10 17.5 10 17.5M2.5 10H17.5" stroke="${T.green}" stroke-width="1.5"
                      stroke-linecap="round"/>
              </svg>
            </div>
            <div style="font-family:${T.font};font-size:10px;font-weight:600;
                        color:${T.textMuted};letter-spacing:0.08em;text-transform:uppercase;
                        margin-bottom:4px;">Website</div>
            <a href="https://www.gympoint.in" target="_blank"
               style="font-family:${T.font};font-size:12px;color:${T.green};
                      text-decoration:none;font-weight:500;">
              www.gympoint.in
            </a>
          </div>
        </td>
      </tr>
    </table>

  </td>
</tr>`;
}

/* ─── FOOTER ──────────────────────────────────────────────────────────────── */

function footerHtml(year) {
  const y = year || new Date().getFullYear();
  return `
<!-- FOOTER -->
<tr>
  <td style="background:${T.dark};padding:36px 40px;border-radius:0 0 ${T.radius} ${T.radius};
             text-align:center;">

    <!-- Social icons -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 auto 24px;">
      <tr>

        <!-- Facebook -->
        <td style="padding:0 6px;">
          <a href="#" target="_blank"
             style="display:inline-block;width:36px;height:36px;background:rgba(255,255,255,0.08);
                    border-radius:8px;line-height:36px;text-align:center;text-decoration:none;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-top:10px;">
              <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"
                    stroke="white" stroke-width="1.8" stroke-linecap="round"
                    stroke-linejoin="round"/>
            </svg>
          </a>
        </td>

        <!-- Instagram -->
        <td style="padding:0 6px;">
          <a href="#" target="_blank"
             style="display:inline-block;width:36px;height:36px;background:rgba(255,255,255,0.08);
                    border-radius:8px;line-height:36px;text-align:center;text-decoration:none;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-top:10px;">
              <rect x="2" y="2" width="20" height="20" rx="5" stroke="white" stroke-width="1.8"/>
              <circle cx="12" cy="12" r="4" stroke="white" stroke-width="1.8"/>
              <circle cx="17.5" cy="6.5" r="1" fill="white"/>
            </svg>
          </a>
        </td>

        <!-- X / Twitter -->
        <td style="padding:0 6px;">
          <a href="#" target="_blank"
             style="display:inline-block;width:36px;height:36px;background:rgba(255,255,255,0.08);
                    border-radius:8px;line-height:36px;text-align:center;text-decoration:none;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="white"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-top:10px;">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68
                       l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
            </svg>
          </a>
        </td>

        <!-- LinkedIn -->
        <td style="padding:0 6px;">
          <a href="#" target="_blank"
             style="display:inline-block;width:36px;height:36px;background:rgba(255,255,255,0.08);
                    border-radius:8px;line-height:36px;text-align:center;text-decoration:none;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                 xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-top:10px;">
              <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6z"
                    stroke="white" stroke-width="1.8" stroke-linecap="round"
                    stroke-linejoin="round"/>
              <rect x="2" y="9" width="4" height="12" stroke="white" stroke-width="1.8"
                    stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="4" cy="4" r="2" stroke="white" stroke-width="1.8"/>
            </svg>
          </a>
        </td>

      </tr>
    </table>

    <!-- Divider -->
    <div style="border-top:1px solid rgba(255,255,255,0.08);margin-bottom:20px;"></div>

    <p style="font-family:${T.font};font-size:13px;color:#94A3B8;margin:0 0 6px;">
      &copy; ${y} GymPoint. All rights reserved.
    </p>
    <p style="font-family:${T.font};font-size:12px;color:#475569;margin:0;">
      Powered by Rudransh Infotech Private Limited
    </p>

  </td>
</tr>`;
}

/* ─── CARD WRAPPER ────────────────────────────────────────────────────────── */

function card(rows) {
  return `
<!--[if mso]>
<table role="presentation" align="center" border="0" cellpadding="0" cellspacing="0" width="600">
<tr><td>
<![endif]-->
<table role="presentation" class="email-container" border="0" cellpadding="0" cellspacing="0"
       style="max-width:600px;width:100%;border-radius:${T.radius};
              overflow:hidden;box-shadow:0 8px 48px rgba(0,0,0,0.12);
              background:${T.card};">
  ${rows}
</table>
<!--[if mso]></td></tr></table><![endif]-->`;
}

/* ─── PUBLIC API ──────────────────────────────────────────────────────────── */

/**
 * Full OTP + verify-button email.
 *
 * @param {{ name: string, otp: string|number, verificationUrl: string, expiryMinutes: number }} opts
 * @returns {string} Complete HTML email string
 */
function generateOtpEmail({ name, otp, expiryMinutes = 10 }) {
    const year = new Date().getFullYear();
  const rows = [
    headerHtml(),
    heroHtml(name),
    otpCardHtml(otp, expiryMinutes),
    securityNoticeHtml(),
    supportHtml(),
    footerHtml(year),
].join('\n');

  return shell(card(rows), year);
}

/**
 * Verify-button-only email (no OTP displayed).
 *
 * @param {{ name: string, verificationUrl: string }} opts
 * @returns {string} Complete HTML email string
 */


module.exports = { generateOtpEmail,  };
