const crypto = require('crypto');

/**
 * Deterministic invoice number from Razorpay order + payment + paid instant.
 * Keep in sync with `gympoint/src/lib/subscriptionInvoiceNumber.ts`.
 */
function generateSubscriptionInvoiceNumber(orderId, paymentId, paidAt) {
  let d = paidAt instanceof Date && !Number.isNaN(paidAt.getTime()) ? paidAt : new Date(paidAt);
  if (Number.isNaN(d.getTime())) d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const base = `${String(orderId || '')}|${String(paymentId || '')}|${d.toISOString()}`;
  const hex = crypto.createHash('sha256').update(base, 'utf8').digest('hex').slice(0, 12).toUpperCase();
  return `GP-INV-${y}${m}${day}-${hex}`;
}

module.exports = { generateSubscriptionInvoiceNumber };
