const { generateOtpEmail, generateVerifyEmail } = require('../src/services/emailTemplates.js');

const html = generateOtpEmail({
  name: 'Arjun',
  otp: '847698',
  verificationUrl: 'https://app.gympoint.in/verify?token=abc',
  expiryMinutes: 10,
});

const html2 = generateVerifyEmail({
  name: 'Priya',
  verificationUrl: 'https://app.gympoint.in/verify?token=xyz',
});

const checks = [
  ['DOCTYPE',               html.includes('<!DOCTYPE html>')],
  ['Inter font',            html.includes('fonts.googleapis.com/css2?family=Inter')],
  ['Responsive meta',       html.includes('width=device-width')],
  ['Green gradient header', html.includes('linear-gradient(135deg,#15803D')],
  ['GymPoint brand',        html.includes('GymPoint')],
  ['Manage Train Grow',     html.includes('Manage')],
  ['Verify Your Email',     html.includes('Verify Your Email')],
  ['Verify button',         html.includes('Verify Email Address')],
  ['OTP divider',           html.includes('OR USE THIS OTP CODE')],
  ['OTP digit 8',           html.includes('>8<')],
  ['OTP digit 4',           html.includes('>4<')],
  ['OTP expiry 10 min',     html.includes('10 minutes')],
  ['Never share',           html.includes('Never share')],
  ['Security notice',       html.includes("Didn")],
  ['Support email',         html.includes('support@gympoint.in')],
  ['Support phone',         html.includes('+91 98765 43210')],
  ['Support website',       html.includes('www.gympoint.in')],
  ['Social icons',          html.includes('facebook') || html.includes('Facebook') || html.includes('18.244')],
  ['Copyright',             html.includes('GymPoint. All rights reserved')],
  ['Rudransh Infotech',     html.includes('Rudransh Infotech')],
  ['Outlook VML',           html.includes('v:roundrect')],
  ['Mobile media query',    html.includes('@media screen')],
  ['generateVerifyEmail OK',html2.includes('Verify Your Email') && !html2.includes('OR USE THIS OTP CODE')],
];

let pass = 0, fail = 0;
checks.forEach(([label, ok]) => {
  console.log((ok ? '  OK' : '  FAIL'), label);
  ok ? pass++ : fail++;
});
console.log('\nResult: ' + pass + '/' + checks.length + ' passed' + (fail ? ' -- FAILURES: ' + fail : ''));
process.exit(fail > 0 ? 1 : 0);
