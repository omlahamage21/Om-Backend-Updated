const { monthlyPaiseFromPlanDoc, yearlyPaiseFromPlanDoc } = require('../utils/planPricingFromDoc');

/**
 * Shared subscription checkout amount math (keep in sync with Razorpay create-order).
 */
function computeAmountFromPlan(planDoc, billingMode, durationMonths) {
  const monthly = monthlyPaiseFromPlanDoc(planDoc);
  if (!monthly || monthly < 100) {
    return null;
  }
  let amountPaise;
  let durationDays;
  let orderMeta;

  if (billingMode === 'yearly') {
    const y = yearlyPaiseFromPlanDoc(planDoc);
    const yearlyTotal = y && y >= 100 ? y : Math.round(monthly * 12 * 0.83);
    amountPaise = yearlyTotal;
    durationDays = 365;
    orderMeta = { billing_mode: 'yearly', duration_months: 12, duration_days: durationDays };
  } else {
    const m = Math.max(1, Math.min(12, Number(durationMonths) || 1));
    amountPaise = Math.round(monthly * m);
    durationDays = m * 30;
    orderMeta = { billing_mode: 'monthly', duration_months: m, duration_days: durationDays };
  }

  return { amountPaise, durationDays, orderMeta };
}

module.exports = { computeAmountFromPlan };
