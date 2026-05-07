/**
 * Normalize plan / order amount fields from Mongo (number, Decimal128, Int64) or plain JSON.
 * @param {unknown} v
 * @returns {number}
 */
function coercePaise(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v);
  if (typeof v === 'string') {
    const n = parseInt(String(v).replace(/[, ]/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof v === 'object') {
    if (typeof v.$numberDecimal === 'string') {
      const n = Math.round(Number(v.$numberDecimal));
      return Number.isFinite(n) ? n : 0;
    }
    if (typeof v.$numberLong === 'string') {
      const n = parseInt(v.$numberLong, 10);
      return Number.isFinite(n) ? n : 0;
    }
    if (typeof v.$numberInt === 'string' || typeof v.$numberInt === 'number') {
      const n = typeof v.$numberInt === 'number' ? v.$numberInt : parseInt(String(v.$numberInt), 10);
      return Number.isFinite(n) ? n : 0;
    }
    if (typeof v.toString === 'function' && v._bsontype) {
      const n = parseInt(String(v.toString()).replace(/[, ]/g, ''), 10);
      return Number.isFinite(n) ? n : 0;
    }
  }
  return 0;
}

module.exports = { coercePaise };
