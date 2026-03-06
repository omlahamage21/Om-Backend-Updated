const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config');
const { getCollection, toId, toResponse } = require('../db');

function isRazorpayConfigured() {
  return !!(config.razorpayKeyId && config.razorpayKeySecret);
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

    const { plan_id, amount_paise: bodyAmount, currency = 'INR', receipt } = req.body;
    let amountPaise = bodyAmount;

    if (plan_id && !amountPaise) {
      const plansCol = getCollection('plans');
      const pid = toId(plan_id);
      if (!pid) return res.status(400).json({ detail: 'Invalid plan_id' });
      const plan = await plansCol.findOne({ _id: pid });
      if (!plan) return res.status(404).json({ detail: 'Plan not found' });
      amountPaise = plan.amount_paise;
      if (!amountPaise || amountPaise < 100) {
        return res.status(400).json({ detail: 'This plan is not available for online payment. Contact sales.' });
      }
    }

    if (!amountPaise || amountPaise < 100) {
      return res.status(400).json({ detail: 'amount_paise is required and must be at least 100 (₹1)' });
    }

    const razorpay = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret,
    });

    const receiptId = receipt || `gympoint_${Date.now()}_${userId}`;
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency,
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
    });

    res.status(201).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: config.razorpayKeyId,
    });
  } catch (err) {
    if (err.error?.description) {
      return res.status(400).json({ detail: err.error.description });
    }
    next(err);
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
    const list = docs.map((d) => ({
      id: d._id.toString(),
      order_id: d.order_id,
      payment_id: d.payment_id || null,
      amount: d.amount,
      currency: d.currency,
      status: d.status,
      plan_id: d.plan_id ? d.plan_id.toString() : null,
      created_at: d.created_at,
      paid_at: d.paid_at || null,
    }));
    res.json(list);
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrder, verifyPayment, paymentStatus, isRazorpayConfigured };
