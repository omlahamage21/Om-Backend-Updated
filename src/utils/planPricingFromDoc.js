const { coercePaise } = require('./coercePaise');

/**
 * Infer paise from marketing strings like "₹1,499", "INR 2999", "Rs. 1499".
 * Returns 0 if nothing numeric found (e.g. "Talk to sales").
 */
function parsePriceDisplayToPaise(display) {
  if (display == null || display === '') return 0;
  const s = String(display).replace(/,/g, '').replace(/\u00a0/g, ' ').trim();
  const m = s.match(/(?:[\u20B9₹]|INR\s*|Rs\.?\s*)(\d+(?:\.\d{1,2})?)/i);
  if (!m) return 0;
  const major = Number(m[1]);
  if (!Number.isFinite(major) || major <= 0) return 0;
  const paise = Math.round(major * 100);
  return paise >= 100 ? paise : 0;
}

/** Monthly subscription charge in paise (DB field or price_display fallback). */
function monthlyPaiseFromPlanDoc(doc) {
  if (!doc || typeof doc !== 'object') return 0;
  let ap = coercePaise(doc.amount_paise);
  if (ap >= 100) return ap;
  ap = parsePriceDisplayToPaise(doc.price_display);
  return ap >= 100 ? ap : 0;
}

/** Yearly total in paise when set; else try annual_display strings. */
function yearlyPaiseFromPlanDoc(doc) {
  if (!doc || typeof doc !== 'object') return 0;
  let yp = coercePaise(doc.yearly_amount_paise);
  if (yp >= 100) return yp;
  yp = parsePriceDisplayToPaise(doc.annual_display);
  if (yp >= 100) return yp;
  yp = parsePriceDisplayToPaise(doc.annual_display_alt);
  return yp >= 100 ? yp : 0;
}

module.exports = {
  parsePriceDisplayToPaise,
  monthlyPaiseFromPlanDoc,
  yearlyPaiseFromPlanDoc,
};
