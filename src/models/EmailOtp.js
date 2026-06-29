/**
 * EmailOtp — pre-registration email OTP collection helper.
 *
 * Uses raw MongoDB (no Mongoose) to match the rest of the project.
 * Collection: email_otps
 *
 * TTL index on expiresAt (expireAfterSeconds: 0) lets MongoDB auto-delete
 * expired documents without any cron job.
 */

const { getCollection: _getCol } = require('../db');

const COLLECTION = 'email_otps';

/** Return the raw MongoDB collection handle. */
function getCollection() {
  return _getCol(COLLECTION);
}

/**
 * Create required indexes.
 * Call once at startup (called from server.js after DB connects).
 */
async function ensureIndexes() {
  const col = getCollection();
  await Promise.all([
    // TTL — auto-delete once expiresAt is past
    col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, background: true }),
    // Fast lookup by email + purpose
    col.createIndex({ email: 1, purpose: 1 }, { background: true }),
  ]);
}

module.exports = { getCollection, ensureIndexes, COLLECTION };
