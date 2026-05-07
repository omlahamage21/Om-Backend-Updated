const Joi = require('joi');

const createOrderSchema = {
  body: Joi.object({
    plan_id: Joi.string().optional().allow('', null),
    /** Paise (smallest currency unit). Same as `amount` in Razorpay docs. */
    amount_paise: Joi.number().integer().min(100).max(99999999).optional(),
    /** Tutorial-style alias for amount in paise when not using plan_id. */
    amount: Joi.number().integer().min(100).max(99999999).optional(),
    currency: Joi.string().valid('INR').empty(null, '').default('INR'),
    /** Razorpay allows max 40 characters; longer values are truncated server-side. */
    receipt: Joi.string().max(40).optional(),
    billing_mode: Joi.string().valid('monthly', 'yearly').default('monthly'),
    /** For monthly: 1|3|6|12. For yearly: ignored (treated as 12-month term). */
    duration_months: Joi.number().integer().valid(1, 3, 6, 12).default(1),
    coupon_code: Joi.string().max(40).allow('', null).optional(),
  }),
};

const verifyPaymentSchema = {
  body: Joi.object({
    razorpay_order_id: Joi.string().required(),
    razorpay_payment_id: Joi.string().required(),
    razorpay_signature: Joi.string().required(),
    plan_id: Joi.string().optional().allow('', null),
  }),
};

const checkoutEventSchema = {
  body: Joi.object({
    order_id: Joi.string().required(),
    status: Joi.string().valid('cancelled', 'failed').required(),
    reason: Joi.string().max(512).allow('', null).optional(),
  }),
};

module.exports = { createOrderSchema, verifyPaymentSchema, checkoutEventSchema };
