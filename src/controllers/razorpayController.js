const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config');
const { getCollection, toId, toResponse } = require('../db');
const { INVOICE_DOC_ID, mergePlatformInvoiceSettings } = require('../utils/platformInvoiceDefaults');
const { computeAmountFromPlan } = require('../services/subscriptionOrderAmount');
const { normalizeCouponCode, assertCouponApplicable, applyDiscountToAmount } = require('../services/couponApply');
const {
  sendSubscriptionPaymentSuccessEmail,
  sendSubscriptionPaymentFailedEmail,
} = require('../services/emailService');

function isRazorpayConfigured() {
  return !!(config.razorpayKeyId && config.razorpayKeySecret);
}

/**
 * Razorpay Orders API: receipt max 40 chars and must be alphanumeric only
 * (underscores / spaces often cause a 400 from Razorpay).
 */
function buildRazorpayReceipt(clientReceipt, userId) {
  const alnum = (s) => String(s ?? '').replace(/[^a-zA-Z0-9]/g, '');
  const fromClient = alnum(clientReceipt).slice(0, 40);
  if (fromClient.length > 0) return fromClient;
  const t = Date.now().toString(36);
  const rand = crypto.randomBytes(5).toString('hex');
  const uid = alnum(userId).slice(-10);
  const base = `gp${t}${rand}${uid}`;
  return base.slice(0, 40);
}

function razorpayErrorDetail(err) {
  return (
    err?.error?.description ||
    err?.error?.reason ||
    err?.error?.code ||
    err?.description ||
    (typeof err?.message === 'string' ? err.message : null) ||
    null
  );
}

async function createOrder(req, res, next) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        detail: 'Payment gateway is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      });
    }
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });

    const {
      plan_id: rawPlanId,
      amount_paise: bodyAmountPaise,
      amount: bodyAmountAlt,
      currency = 'INR',
      receipt,
      billing_mode: rawMode,
      duration_months: rawMonths,
      coupon_code: rawCouponCode,
    } = req.body;
    const plan_id = rawPlanId != null && String(rawPlanId).trim() !== '' ? String(rawPlanId).trim() : '';
    const bodyAmount = bodyAmountPaise ?? bodyAmountAlt;
    const billingMode = rawMode === 'yearly' ? 'yearly' : 'monthly';
    const durationMonths = [1, 3, 6, 12].includes(Number(rawMonths)) ? Number(rawMonths) : 1;

    let amountPaise = bodyAmount;
    let durationDays = 30;
    let orderMeta = { billing_mode: billingMode, duration_months: durationMonths, duration_days: durationDays };
    let baseAmountPaise = null;
    let discountPaise = 0;
    let couponId = null;
    let couponCodeStored = null;

    // When plan_id is set, always derive amount server-side (ignore tampered body amounts).
    if (plan_id) {
      const plansCol = getCollection('plans');
      const pid = toId(plan_id);
      if (!pid) return res.status(400).json({ detail: 'Invalid plan_id' });
      const plan = await plansCol.findOne({ _id: pid });
      if (!plan) return res.status(404).json({ detail: 'Plan not found' });
      const computed = computeAmountFromPlan(plan, billingMode, durationMonths);
      if (!computed) {
        return res.status(400).json({ detail: 'This plan is not available for online payment. Contact support to upgrade.' });
      }
      amountPaise = computed.amountPaise;
      durationDays = computed.durationDays;
      orderMeta = computed.orderMeta;
      baseAmountPaise = amountPaise;

      const normCoupon = normalizeCouponCode(rawCouponCode);
      if (normCoupon) {
        const couponsCol = getCollection('coupons');
        const coupon = await couponsCol.findOne({ code: normCoupon });
        if (!coupon) {
          return res.status(400).json({ detail: 'Invalid coupon code' });
        }
        const check = assertCouponApplicable(coupon, plan_id, new Date());
        if (!check.ok) {
          return res.status(400).json({ detail: check.detail });
        }
        const applied = applyDiscountToAmount(amountPaise, coupon);
        discountPaise = applied.discountPaise;
        amountPaise = applied.finalPaise;
        couponId = coupon._id;
        couponCodeStored = coupon.code;
      }
    } else if (bodyAmount) {
      baseAmountPaise = bodyAmount;
      orderMeta = {
        billing_mode: billingMode,
        duration_months: durationMonths,
        duration_days: 30 * durationMonths,
      };
    }

    if (!amountPaise || amountPaise < 100) {
      return res.status(400).json({
        detail:
          'Amount must be at least 100 paise (₹1). Send plan_id for subscription checkout, or amount / amount_paise in paise.',
      });
    }
    if (amountPaise > 99999999) {
      return res.status(400).json({ detail: 'Amount too large' });
    }

    const razorpay = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret,
    });

    const receiptId = buildRazorpayReceipt(receipt, userId);
    const currencyInr = String(currency || 'INR').trim().toUpperCase() === 'INR' ? 'INR' : 'INR';
    const order = await razorpay.orders.create({
      amount: Math.round(Number(amountPaise)),
      currency: currencyInr,
      receipt: receiptId,
    });

    const ordersCol = getCollection('razorpay_orders');
    await ordersCol.insertOne({
      order_id: order.id,
      amount: amountPaise,
      currency,
      receipt: receiptId,
      plan_id: plan_id ? toId(plan_id) : null,
      user_id: toId(userId),
      status: 'created',
      created_at: new Date(),
      billing_mode: orderMeta.billing_mode,
      duration_months: orderMeta.duration_months,
      duration_days: orderMeta.duration_days,
      base_amount_paise: baseAmountPaise,
      discount_paise: discountPaise > 0 ? discountPaise : null,
      coupon_id: couponId,
      coupon_code: couponCodeStored,
    });

    res.status(201).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: config.razorpayKeyId,
    });
  } catch (err) {
    const rpDesc = razorpayErrorDetail(err);
    const statusFromSdk = err.statusCode || err.status;
    if (rpDesc) {
      const clientErr = !statusFromSdk || (statusFromSdk >= 400 && statusFromSdk < 500);
      return res.status(clientErr ? 400 : 500).json({
        detail: rpDesc,
      });
    }
    console.error('[razorpay] createOrder', err);
    return res.status(500).json({ detail: 'Razorpay order creation failed. Please try again later.' });
  }
}

function verifySignature(orderId, paymentId, signature) {
  const body = `${orderId}|${paymentId}`;
  const expected = crypto
    .createHmac('sha256', config.razorpayKeySecret)
    .update(body)
    .digest('hex');
  return expected === signature;
}

async function verifyPayment(req, res, next) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({ detail: 'Payment gateway is not configured.' });
    }
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan_id } = req.body;

    const valid = verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    if (!valid) {
      return res.status(400).json({ detail: 'Payment verification failed. Invalid signature.' });
    }

    const ordersCol = getCollection('razorpay_orders');
    const orderDoc = await ordersCol.findOne({
      order_id: razorpay_order_id,
      user_id: toId(userId),
      status: 'created',
    });
    if (!orderDoc) {
      return res.status(404).json({ detail: 'Order not found or already verified.' });
    }

    await ordersCol.updateOne(
      { order_id: razorpay_order_id },
      {
        $set: {
          payment_id: razorpay_payment_id,
          status: 'paid',
          paid_at: new Date(),
          plan_id: plan_id && toId(plan_id) ? toId(plan_id) : orderDoc.plan_id,
        },
      }
    );

    if (orderDoc.coupon_id) {
      try {
        const couponsCol = getCollection('coupons');
        await couponsCol.updateOne(
          { _id: orderDoc.coupon_id },
          { $inc: { redemption_count: 1 }, $set: { updated_at: new Date() } },
        );
      } catch (_) {
        // Non-blocking
      }
    }

    // Activate subscription for gym_admin: apply plan to their gym.
    try {
      const usersCol = getCollection('users');
      const u = await usersCol.findOne(
        { _id: toId(userId) },
        { projection: { role: 1, gym_id: 1, email: 1, name: 1, phone: 1 } }
      );
      if (u?.role === 'gym_admin' && u.gym_id) {
        const gymsCol = getCollection('gyms');
        const plansCol = getCollection('plans');
        const gid = toId(u.gym_id);
        const resolvedPlanId = (plan_id && toId(plan_id)) ? toId(plan_id) : orderDoc.plan_id;
        if (gid && resolvedPlanId) {
          const planDoc = await plansCol.findOne({ _id: resolvedPlanId });
          if (planDoc) {
            const fromOrder = Number(orderDoc.duration_days);
            const fromPlan = Math.max(1, Math.min(3650, Number(planDoc.duration_days) || 30));
            const durDays = fromOrder > 0 ? Math.max(1, Math.min(3650, fromOrder)) : fromPlan;
            const now = new Date();
            const exp = new Date(Date.now() + durDays * 24 * 60 * 60 * 1000);
            await gymsCol.updateOne(
              { _id: gid },
              {
                $set: {
                  current_plan_id: resolvedPlanId,
                  plan: String(planDoc.name || '').trim() || 'basic',
                  subscription_expiry: exp,
                  subscription_status: 'active',
                  updated_at: now,
                },
              }
            );

            // Professional confirmation + tax invoice email (best-effort).
            try {
              const siteCol = getCollection('site_settings');
              const invoiceRaw = await siteCol.findOne({ _id: INVOICE_DOC_ID });
              const invoiceSettings = mergePlatformInvoiceSettings(invoiceRaw);

              const gymDoc = await gymsCol.findOne({ _id: gid }, { projection: { name: 1, address: 1 } });
              const gymAddress = gymDoc?.address && String(gymDoc.address).trim() ? String(gymDoc.address).trim() : null;
              await sendSubscriptionPaymentSuccessEmail({
                to: u.email,
                name: u.name,
                gymName: gymDoc?.name || null,
                planName: planDoc.name || null,
                amountPaise: orderDoc.amount,
                paidAt: now,
                subscriptionExpiry: exp,
                orderId: razorpay_order_id,
                paymentId: razorpay_payment_id,
                invoiceSettings,
                billingMode: orderDoc.billing_mode || null,
                durationDays: durDays,
                gymAddress,
                contactPhone: u.phone && String(u.phone).trim() ? String(u.phone).trim() : null,
                clientGstin: null,
              });
            } catch (_) {
              // Non-blocking
            }
          }
        }
      }
    } catch (_) {
      // Non-blocking: payment verification is authoritative.
    }

    res.json({
      detail: 'Payment verified successfully.',
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id,
      amount: orderDoc.amount,
      plan_id: orderDoc.plan_id ? orderDoc.plan_id.toString() : null,
    });
  } catch (err) {
    next(err);
  }
}

async function paymentStatus(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const ordersCol = getCollection('razorpay_orders');
    const docs = await ordersCol
      .find({ user_id: toId(userId) })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray();
    const planIds = [
      ...new Set(
        docs
          .map((d) => d.plan_id)
          .filter(Boolean)
          .map((id) => toId(id))
          .filter(Boolean)
      ),
    ];
    const plansCol = getCollection('plans');
    const planDocs =
      planIds.length > 0
        ? await plansCol.find({ _id: { $in: planIds } }, { projection: { name: 1 } }).toArray()
        : [];
    const planNameById = new Map(planDocs.map((p) => [p._id.toString(), String(p.name || '').trim() || null]));

    const list = docs.map((d) => ({
      id: d._id.toString(),
      order_id: d.order_id,
      payment_id: d.payment_id || null,
      amount: d.amount,
      currency: d.currency,
      status: d.status,
      plan_id: d.plan_id ? d.plan_id.toString() : null,
      plan_name: d.plan_id ? planNameById.get(d.plan_id.toString()) || null : null,
      billing_mode: d.billing_mode || null,
      duration_months: d.duration_months != null ? Number(d.duration_months) : null,
      duration_days: d.duration_days != null ? Number(d.duration_days) : null,
      failure_reason: d.failure_reason || null,
      created_at: d.created_at,
      paid_at: d.paid_at || null,
    }));
    res.json(list);
  } catch (err) {
    next(err);
  }
}

async function checkoutEvent(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const { order_id, status, reason } = req.body || {};
    if (!order_id || !status) return res.status(400).json({ detail: 'order_id and status are required' });

    const ordersCol = getCollection('razorpay_orders');
    const existing = await ordersCol.findOne({ order_id, user_id: toId(userId) });
    if (!existing) return res.status(404).json({ detail: 'Order not found' });

    // Do not override successful payments.
    if (existing.status === 'paid') {
      return res.json({ detail: 'Order already paid', status: existing.status });
    }

    const now = new Date();
    await ordersCol.updateOne(
      { order_id, user_id: toId(userId) },
      {
        $set: {
          status,
          failure_reason: reason ? String(reason).slice(0, 512) : null,
          updated_at: now,
        },
      }
    );

    // Best-effort payment failure/cancel email for gym_admin.
    try {
      const usersCol = getCollection('users');
      const u = await usersCol.findOne(
        { _id: toId(userId) },
        { projection: { role: 1, gym_id: 1, email: 1, name: 1 } }
      );
      if (u?.role === 'gym_admin' && u.gym_id && u.email) {
        const gymsCol = getCollection('gyms');
        const gymDoc = await gymsCol.findOne({ _id: toId(u.gym_id) }, { projection: { name: 1 } });
        await sendSubscriptionPaymentFailedEmail({
          to: u.email,
          name: u.name,
          gymName: gymDoc?.name || null,
          orderId: order_id,
          status,
          reason: reason ? String(reason).slice(0, 512) : null,
        });
      }
    } catch (_) {
      // Non-blocking
    }

    res.json({ detail: 'Order updated', order_id, status });
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrder, verifyPayment, paymentStatus, checkoutEvent, isRazorpayConfigured };
