function normalizeCouponCode(code) {
  if (!code || typeof code !== 'string') return '';
  return code.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * @param {object} coupon - Mongo coupon doc
 * @param {string|null} planId - string id
 * @param {Date} now
 * @returns {{ ok: boolean, detail?: string }}
 */
function assertCouponApplicable(coupon, planId, now) {
  if (!coupon || !coupon.is_active) {
    return { ok: false, detail: 'This coupon is not active.' };
  }
  if (coupon.applies_to && coupon.applies_to !== 'subscription' && coupon.applies_to !== 'all') {
    return { ok: false, detail: 'This coupon cannot be used here.' };
  }
  if (coupon.valid_from && now < new Date(coupon.valid_from)) {
    return { ok: false, detail: 'This coupon is not valid yet.' };
  }
  if (coupon.valid_until && now > new Date(coupon.valid_until)) {
    return { ok: false, detail: 'This coupon has expired.' };
  }
  if (coupon.max_redemptions != null && Number(coupon.redemption_count || 0) >= Number(coupon.max_redemptions)) {
    return { ok: false, detail: 'This coupon has reached its usage limit.' };
  }
  const allowed = coupon.plan_ids;
  if (Array.isArray(allowed) && allowed.length > 0 && planId) {
    const pid = String(planId);
    const match = allowed.some((id) => {
      try {
        return id && id.toString() === pid;
      } catch {
        return false;
      }
    });
    if (!match) {
      return { ok: false, detail: 'This coupon does not apply to the selected plan.' };
    }
  }
  return { ok: true };
}

/**
 * @param {number} amountPaise - pre-discount
 * @param {object} coupon
 * @returns {{ discountPaise: number, finalPaise: number }}
 */
function applyDiscountToAmount(amountPaise, coupon) {
  const base = Math.max(0, Math.floor(Number(amountPaise) || 0));
  let discount = 0;
  if (coupon.discount_type === 'percent') {
    const pct = Math.min(100, Math.max(0, Number(coupon.discount_value) || 0));
    discount = Math.floor((base * pct) / 100);
    const cap = coupon.max_discount_paise;
    if (cap != null && Number(cap) > 0) {
      discount = Math.min(discount, Math.floor(Number(cap)));
    }
  } else if (coupon.discount_type === 'fixed_paise') {
    discount = Math.floor(Number(coupon.discount_value) || 0);
  } else {
    discount = 0;
  }
  discount = Math.min(discount, Math.max(0, base - 100));
  const finalPaise = Math.max(100, base - discount);
  return { discountPaise: base - finalPaise, finalPaise };
}

module.exports = {
  normalizeCouponCode,
  assertCouponApplicable,
  applyDiscountToAmount,
};
