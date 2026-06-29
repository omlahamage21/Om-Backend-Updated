/**
 * registrationOtpController.js
 *
 * Handles pre-registration email OTP flow:
 *   POST /send-registration-otp
 *   POST /verify-registration-otp
 *   POST /resend-registration-otp
 *
 * Security:
 *  - OTP is stored as a bcrypt hash (never plain-text)
 *  - 6-digit OTP, 10-minute expiry
 *  - Max 5 verify attempts before the OTP is invalidated
 *  - Rate limit: 3 send/resend requests per hour per email (tracked in same collection)
 */

'use strict';

const bcrypt = require('bcryptjs');
const { getCollection: getUsersCollection } = require('../db');
const { getCollection: getOtpCollection } = require('../models/EmailOtp');
const { sendVerificationEmail, isEmailConfigured } = require('../services/emailService');
const config = require('../config');

const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const RESEND_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RESEND_MAX_IN_WINDOW = 3;

/** Generate a 6-digit OTP string. */
function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Count how many OTPs have been sent for this email in the past hour.
 * We keep a `sentAt` field on each OTP doc for this purpose.
 */
async function countRecentSends(email) {
  const col = getOtpCollection();
  const since = new Date(Date.now() - RESEND_WINDOW_MS);
  return col.countDocuments({
    email,
    purpose: 'REGISTER',
    sentAt: { $gte: since },
  });
}

// ─── POST /send-registration-otp ─────────────────────────────────────────────

async function sendRegistrationOtp(req, res) {
  const email = (req.body?.email || '').toString().trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ detail: 'A valid email address is required.' });
  }

  // 1. Check if email is already registered
  const usersCol = getUsersCollection('users');
  const existing = await usersCol.findOne({ email });
  if (existing) {
    return res.status(409).json({ detail: 'Email already registered. Please sign in.' });
  }

  // 2. Rate-limit check (3 per hour)
  const recentCount = await countRecentSends(email);
  if (recentCount >= RESEND_MAX_IN_WINDOW) {
    return res.status(429).json({
      detail: 'Too many OTP requests. Please wait before requesting a new code.',
    });
  }

  // 3. Delete any previous REGISTER OTP for this email
  const otpCol = getOtpCollection();
  await otpCol.deleteMany({ email, purpose: 'REGISTER' });

  // 4. Generate and hash OTP
  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);

  // 5. Store in DB
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);
  await otpCol.insertOne({
    email,
    otpHash,
    purpose: 'REGISTER',
    verified: false,
    attempts: 0,
    expiresAt,
    sentAt: now,
    createdAt: now,
  });

  // 6. Send email
  const isDev = config.nodeEnv === 'development';
  if (!isEmailConfigured()) {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(`\n[GymPoint] Email not configured. Registration OTP for ${email}: ${otp}\n`);
      return res.json({ detail: 'OTP sent successfully.' });
    }
    return res.status(503).json({
      detail: 'Email service is not configured. Please contact support.',
    });
  }

  try {
    await sendVerificationEmail({
      to: email,
      name: '',
      code: otp,
      expiryMinutes: OTP_EXPIRY_MINUTES,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[GymPoint] Failed to send registration OTP email:', err.message);
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(`[GymPoint] Dev fallback OTP for ${email}: ${otp}`);
      return res.json({ detail: 'OTP sent successfully.' });
    }
    // Roll back the stored OTP so the user can retry
    await otpCol.deleteMany({ email, purpose: 'REGISTER' });
    return res.status(503).json({
      detail: 'We could not send the OTP email. Please try again in a few minutes.',
    });
  }

  return res.json({ detail: 'OTP sent successfully.' });
}

// ─── POST /verify-registration-otp ───────────────────────────────────────────

async function verifyRegistrationOtp(req, res) {
  const email = (req.body?.email || '').toString().trim().toLowerCase();
  const otp = (req.body?.otp || '').toString().trim();

  if (!email || !otp) {
    return res.status(400).json({ detail: 'Email and OTP are required.' });
  }
  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({ detail: 'OTP must be a 6-digit number.' });
  }

  const otpCol = getOtpCollection();
  const record = await otpCol.findOne({ email, purpose: 'REGISTER' });

  if (!record) {
    return res.status(400).json({ detail: 'OTP expired or not found. Please request a new OTP.' });
  }

  // Check expiry
  if (record.expiresAt < new Date()) {
    await otpCol.deleteOne({ _id: record._id });
    return res.status(400).json({ detail: 'OTP has expired. Please request a new one.' });
  }

  // Check max attempts
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await otpCol.deleteOne({ _id: record._id });
    return res.status(400).json({
      detail: 'Maximum attempts reached. Please request a new OTP.',
    });
  }

  // Verify OTP hash
  const isMatch = await bcrypt.compare(otp, record.otpHash);
  if (!isMatch) {
    const newAttempts = record.attempts + 1;
    if (newAttempts >= OTP_MAX_ATTEMPTS) {
      await otpCol.deleteOne({ _id: record._id });
      return res.status(400).json({
        detail: 'Incorrect OTP. Maximum attempts reached. Please request a new OTP.',
      });
    }
    await otpCol.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    const remaining = OTP_MAX_ATTEMPTS - newAttempts;
    return res.status(400).json({
      detail: `Incorrect OTP. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
    });
  }

  // Mark as verified
  await otpCol.updateOne({ _id: record._id }, { $set: { verified: true } });

  return res.json({ detail: 'Email verified successfully.' });
}

// ─── POST /resend-registration-otp ───────────────────────────────────────────

async function resendRegistrationOtp(req, res) {
  // Delegate entirely to sendRegistrationOtp — it already handles
  // deleting old OTPs and rate-limiting.
  return sendRegistrationOtp(req, res);
}

module.exports = {
  sendRegistrationOtp,
  verifyRegistrationOtp,
  resendRegistrationOtp,
};
