const { getCollection, toId, toResponse } = require('../db');
const { computeAmountFromPlan } = require('../services/subscriptionOrderAmount');
const { normalizeCouponCode, assertCouponApplicable, applyDiscountToAmount } = require('../services/couponApply');

function serializeCoupon(doc) {
  const out = toResponse(doc);
  if (Array.isArray(out.plan_ids)) {
    out.plan_ids = out.plan_ids.map((id) => (id && id.toString ? id.toString() : id)).filter(Boolean);
  } else {
    out.plan_ids = [];
  }
  return out;
}

async function listCoupons(req, res, next) {
  try {
    const col = getCollection('coupons');
    const docs = await col.find({}).sort({ created_at: -1 }).toArray();
    res.json(docs.map(serializeCoupon));
  } catch (err) {
    next(err);
  }
}

async function createCoupon(req, res, next) {
  try {
    const body = req.body || {};
    const code = normalizeCouponCode(body.code);
    if (!code) return res.status(400).json({ detail: 'Invalid coupon code' });
    if (body.discount_type === 'percent' && (body.discount_value < 1 || body.discount_value > 100)) {
      return res.status(400).json({ detail: 'Percent discount must be between 1 and 100' });
    }
    if (body.discount_type === 'fixed_paise' && body.discount_value < 100) {
      return res.status(400).json({ detail: 'Fixed discount must be at least 100 paise (₹1)' });
    }

    const col = getCollection('coupons');
    const dup = await col.findOne({ code });
    if (dup) return res.status(409).json({ detail: 'A coupon with this code already exists' });

    const planIds = Array.isArray(body.plan_ids)
      ? body.plan_ids.map((id) => toId(id)).filter(Boolean)
      : [];

    const now = new Date();
    const { insertedId } = await col.insertOne({
      code,
      description: body.description ? String(body.description).trim().slice(0, 500) : null,
      discount_type: body.discount_type,
      discount_value: Number(body.discount_value),
      max_discount_paise: body.max_discount_paise != null ? Number(body.max_discount_paise) : null,
      max_redemptions: body.max_redemptions != null ? Number(body.max_redemptions) : null,
      redemption_count: 0,
      valid_from: body.valid_from ? new Date(body.valid_from) : null,
      valid_until: body.valid_until ? new Date(body.valid_until) : null,
      applies_to: body.applies_to || 'subscription',
      plan_ids: planIds,
      is_active: body.is_active !== false,
      created_at: now,
      updated_at: now,
    });
    const doc = await col.findOne({ _id: insertedId });
    res.status(201).json(serializeCoupon(doc));
  } catch (err) {
    next(err);
  }
}

async function updateCoupon(req, res, next) {
  try {
    const pid = toId(req.params.id);
    if (!pid) return res.status(404).json({ detail: 'Coupon not found' });
    const col = getCollection('coupons');
    const existing = await col.findOne({ _id: pid });
    if (!existing) return res.status(404).json({ detail: 'Coupon not found' });

    const body = req.body || {};
    const update = { updated_at: new Date() };

    if (body.code !== undefined) {
      const code = normalizeCouponCode(body.code);
      if (!code) return res.status(400).json({ detail: 'Invalid coupon code' });
      const dup = await col.findOne({ code, _id: { $ne: pid } });
      if (dup) return res.status(409).json({ detail: 'A coupon with this code already exists' });
      update.code = code;
    }
    if (body.description !== undefined) {
      update.description = body.description ? String(body.description).trim().slice(0, 500) : null;
    }
    if (body.discount_type !== undefined) update.discount_type = body.discount_type;
    if (body.discount_value !== undefined) update.discount_value = Number(body.discount_value);
    if (body.max_discount_paise !== undefined) {
      update.max_discount_paise = body.max_discount_paise != null ? Number(body.max_discount_paise) : null;
    }
    if (body.max_redemptions !== undefined) {
      update.max_redemptions = body.max_redemptions != null ? Number(body.max_redemptions) : null;
    }
    if (body.valid_from !== undefined) update.valid_from = body.valid_from ? new Date(body.valid_from) : null;
    if (body.valid_until !== undefined) update.valid_until = body.valid_until ? new Date(body.valid_until) : null;
    if (body.applies_to !== undefined) update.applies_to = body.applies_to;
    if (body.plan_ids !== undefined) {
      update.plan_ids = Array.isArray(body.plan_ids)
        ? body.plan_ids.map((id) => toId(id)).filter(Boolean)
        : [];
    }
    if (body.is_active !== undefined) update.is_active = !!body.is_active;

    const merged = { ...existing, ...update };
    if (merged.discount_type === 'percent' && (merged.discount_value < 1 || merged.discount_value > 100)) {
      return res.status(400).json({ detail: 'Percent discount must be between 1 and 100' });
    }
    if (merged.discount_type === 'fixed_paise' && merged.discount_value < 100) {
      return res.status(400).json({ detail: 'Fixed discount must be at least 100 paise' });
    }

    await col.updateOne({ _id: pid }, { $set: update });
    const doc = await col.findOne({ _id: pid });
    res.json(serializeCoupon(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteCoupon(req, res, next) {
  try {
    const pid = toId(req.params.id);
    if (!pid) return res.status(404).json({ detail: 'Coupon not found' });
    const col = getCollection('coupons');
    const r = await col.deleteOne({ _id: pid });
    if (r.deletedCount === 0) return res.status(404).json({ detail: 'Coupon not found' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

/** Preview discount for checkout (gym_admin / master_admin). */
async function validateCouponForCheckout(req, res, next) {
  try {
    const { code, plan_id, billing_mode: rawMode, duration_months: rawMonths } = req.body || {};
    const billingMode = rawMode === 'yearly' ? 'yearly' : 'monthly';
    const durationMonths = [1, 3, 6, 12].includes(Number(rawMonths)) ? Number(rawMonths) : 1;
    const norm = normalizeCouponCode(code);
    if (!norm) return res.status(400).json({ detail: 'Coupon code is required' });

    if (!plan_id || !toId(plan_id)) {
      return res.status(400).json({ detail: 'plan_id is required' });
    }

    const plansCol = getCollection('plans');
    const plan = await plansCol.findOne({ _id: toId(plan_id) });
    if (!plan) return res.status(404).json({ detail: 'Plan not found' });

    const computed = computeAmountFromPlan(plan, billingMode, durationMonths);
    if (!computed) {
      return res.status(400).json({ detail: 'This plan is not available for online payment.' });
    }

    const { amountPaise: basePaise } = computed;
    const col = getCollection('coupons');
    const coupon = await col.findOne({ code: norm });
    if (!coupon) {
      return res.json({ valid: false, detail: 'Invalid coupon code' });
    }

    const check = assertCouponApplicable(coupon, plan_id, new Date());
    if (!check.ok) {
      return res.json({ valid: false, detail: check.detail });
    }

    const { discountPaise, finalPaise } = applyDiscountToAmount(basePaise, coupon);
    res.json({
      valid: true,
      code: coupon.code,
      base_amount_paise: basePaise,
      discount_paise: discountPaise,
      final_amount_paise: finalPaise,
      coupon_id: coupon._id.toString(),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCouponForCheckout,
};
