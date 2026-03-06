const Joi = require('joi');

const createOrderSchema = {
  body: Joi.object({
    plan_id: Joi.string().optional().allow('', null),
    amount_paise: Joi.number().integer().min(100).max(99999999).optional(),
    currency: Joi.string().valid('INR').default('INR'),
    receipt: Joi.string().max(64).optional(),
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

module.exports = { createOrderSchema, verifyPaymentSchema };
